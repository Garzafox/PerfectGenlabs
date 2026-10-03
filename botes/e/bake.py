# Variant E · Horneado — Blender Cycles bake of the four tubs (BRIEF-BOTES §3-E). Throwaway prototype.
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup -P bake.py -- <mode> [--ids creatina,electrolitos,...] [--out DIR] [--samples N] [--scale S]
#
# modes
#   test       one front frame per id at the turntable camera (quick look, 1/2 res)
#   foto       front view with each product's reference-photo camera (medidas.json camaras_foto) for comparar.py
#   turntable  36 frames per id (10 deg steps; frame 0 = front, 18 = back), 720 x 900, transparent + ground shadow
#   hero       frame 0 and 18 at 2x (1440 x 1800) for the idle hero / reduced motion
#   card       transparent card still (3/4 front, a touch from above) 600 x 640
#   lineup     all four tubs in a row on a shadow catcher, 2400 x 1100
#
# Units: 1 Blender unit = 1 cm. Tub axis = Z, base at z = 0. The front of the label (u = 0.5) faces -Y, where the
# cameras sit; u grows towards +X (screen right). The tub turns by rotating its parent empty: rotation_z = -k*10 deg
# brings label u = 0.5 + k/36 to the front.
import bpy, bmesh, math, sys, os, json, time
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.normpath(os.path.join(HERE, '..', '_kit'))
M = json.load(open(os.path.join(KIT, 'medidas.json')))
IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry']

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['test']
MODE = argv[0]
def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default
SEL = opt('--ids', ','.join(IDS)).split(',')
OUT = opt('--out', os.path.join(HERE, '_raw'))
SAMPLES = int(opt('--samples', '0'))
SCALE = float(opt('--scale', '1'))
FRAMES = int(opt('--frames', '36'))
VIEW = opt('--view', 'Khronos PBR Neutral')
LOOK = opt('--look', 'AgX - Punchy')
ROLL_SIGN = float(opt('--rollsign', '1'))
EXPOSURE = float(opt('--exposure', '0.9'))

R = M['cuerpo']['diametro'] / 2                      # 4.5
RB = M['cuerpo']['radio_borde_inferior']            # 0.3
Y_SH = M['cuerpo']['y_hombro']                      # 8.95
RING_R = M['anillo_tapa_cuerpo']['diametro'] / 2    # 4.4
Y_LID0 = M['tapa']['y_inferior']                    # 9.1
Y_TOP = M['tapa']['y_superior']                     # 10.5
RL = M['tapa']['radio_borde_superior']              # 0.22
L0, L1 = M['etiqueta']['y_inferior'], M['etiqueta']['y_superior']
WRAP_FROM = M['tapa']['termoencogible']['desde_y']  # 8.8

t_start = time.time()

# ----------------------------------------------------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.015
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    try: sc.cycles.denoising_use_gpu = True
    except Exception: pass
    sc.cycles.max_bounces = 10
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 4
    sc.cycles.transmission_bounces = 6
    sc.cycles.transparent_max_bounces = 16
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 0.5
    sc.cycles.sample_clamp_indirect = 4.0
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.view_settings.view_transform = VIEW
    if VIEW == 'AgX':
        try: sc.view_settings.look = LOOK
        except Exception as e: print('look?', e)
    sc.view_settings.exposure = EXPOSURE
    sc.render.use_persistent_data = True
    return sc

# ------------------------------------------------------------------------------------------------------- geometry
def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

def densify(prof, step):
    """insert points so no straight run is longer than step (for displacement / smooth shading)"""
    out = [prof[0]]
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        n = max(1, int(math.ceil(math.hypot(r1 - r0, y1 - y0) / step)))
        out += [(r0 + (r1 - r0) * k / n, y0 + (y1 - y0) * k / n) for k in range(1, n + 1)]
    return out

def revolve(name, prof, segs, uv=False, sharp_deg=35, mat=None):
    """lathe a (r, z) profile around Z. phi = -pi..pi, point = (r sin phi, -r cos phi, z): phi = 0 faces -Y.
    u = 0.5 + phi / 2pi; v = (z - L0) / (L1 - L0) for the label."""
    verts, faces = [], []
    n = len(prof)
    for j in range(segs + 1):
        phi = -math.pi + 2 * math.pi * j / segs
        s, c = math.sin(phi), math.cos(phi)
        for (r, z) in prof:
            verts.append((r * s, -r * c, z))
    for j in range(segs):
        for i in range(n - 1):
            a = j * n + i; b = (j + 1) * n + i
            faces.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uv:
        lay = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                j, i = divmod(vi, n)
                lay.data[li].uv = (j / segs, (prof[i][1] - L0) / (L1 - L0))
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bm.to_mesh(me); bm.free()
    # outward normals: the profile winding decides; flip if most faces point at the axis
    me.update()
    inward = sum(1 for p in me.polygons if Vector((p.center.x, p.center.y, 0)).dot(p.normal) < -1e-4)
    outward = sum(1 for p in me.polygons if Vector((p.center.x, p.center.y, 0)).dot(p.normal) > 1e-4)
    if inward > outward: me.flip_normals()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp_deg))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    return ob

def body_profile():
    p = [(0, 0)] + arc(R - RB, RB, RB, -math.pi / 2, 0, 12)            # bottom edge radius 0.3
    sh = 0.07                                                           # small shoulder bevel into the ring
    p += [(R, Y_SH - sh)] + arc(R - sh, Y_SH - sh, sh, 0, math.pi / 2, 6)[1:]
    p += [(RING_R + 0.01, Y_SH), (RING_R, Y_SH + 0.01), (RING_R, Y_LID0 - 0.005), (0, Y_LID0 - 0.005)]
    return densify(p, 0.5)

def lid_profile():
    b = 0.05                                                            # lid bottom edge bevel
    p = [(RING_R - 0.02, Y_LID0), (R - b, Y_LID0)] + arc(R - b, Y_LID0 + b, b, -math.pi / 2, 0, 5)[1:]
    p += [(R, Y_TOP - RL)] + arc(R - RL, Y_TOP - RL, RL, 0, math.pi / 2, 12)[1:] + [(0, Y_TOP)]
    return densify(p, 0.25)

def wrap_profile(o=0.022):
    """shrink-wrap shell: from 8.8 on the body, bridging the ring groove, over the lid side and top"""
    p = [(R + o, WRAP_FROM - 0.06), (R + o, Y_SH - 0.1)]
    p += [(R - 0.03 + o, Y_SH), (R - 0.05 + o, (Y_SH + Y_LID0) / 2), (R - 0.02 + o, Y_LID0 + 0.02), (R + o, Y_LID0 + 0.1)]
    p += [(R + o, Y_TOP - RL)] + arc(R - RL, Y_TOP - RL, RL + o, 0, math.pi / 2, 14)[1:] + [(0, Y_TOP + o)]
    return densify(p, 0.06)

def hash_noise(x, y, z, seed):
    """cheap smooth value noise from a sum of rotated sines (deterministic, no textures)"""
    v = 0.0
    for k in range(6):
        a = seed * 1.7 + k * 2.39996
        f = 1.3 ** k
        v += math.sin(f * (x * math.cos(a) + y * math.sin(a)) * 1.9 + z * f * 0.7 * math.sin(a * 1.3) + seed + k) / (1 + k * 0.6)
    return v / 3.0

def wrinkle_shell(ob):
    """displace the shell: horizontal-ish ripples on the side (the long broken highlights in the photos), shallow
    random crinkle on the top, and a slight sag towards the top edge"""
    me = ob.data
    for v in me.vertices:
        x, y, z = v.co
        r = math.hypot(x, y); phi = math.atan2(x, -y)
        if z < Y_TOP - RL - 0.05:            # side: ripples mostly along phi, stretched (bands), stronger near the ring
            d = 0.007 * hash_noise(phi * 7, z * 1.2, 0, 3.1) + 0.0025 * hash_noise(phi * 23, z * 3, 0, 7.7)
            v.co.x += x / r * d; v.co.y += y / r * d
        else:                                 # top + rounded edge: crinkles
            d = 0.008 * hash_noise(x * 0.9, y * 0.9, 0, 5.3) + 0.003 * hash_noise(x * 3.0, y * 3.0, 0, 11.0)
            v.co.z += d
            if r > 0.1:
                v.co.x += x / r * d * 0.4; v.co.y += y / r * d * 0.4
    me.update()

# ------------------------------------------------------------------------------------------------------- materials
def nodes_of(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links

def principled(nodes, **kw):
    p = nodes.new('ShaderNodeBsdfPrincipled')
    for k, v in kw.items():
        p.inputs[k].default_value = v
    return p

def mat_body():
    m = bpy.data.materials.new('body_matte'); nt, N, L = nodes_of(m)
    out = N.new('ShaderNodeOutputMaterial')
    p = principled(N, **{'Base Color': (0.013, 0.013, 0.012, 1), 'Roughness': 0.6, 'Specular IOR Level': 0.45})
    # fine moulded-plastic grain
    tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 6
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.04; bump.inputs['Distance'].default_value = 0.01
    L.new(tc.outputs['Object'], nz.inputs['Vector']); L.new(nz.outputs['Fac'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], p.inputs['Normal'])
    rn = N.new('ShaderNodeMapRange'); rn.inputs['To Min'].default_value = 0.55; rn.inputs['To Max'].default_value = 0.68
    L.new(nz.outputs['Fac'], rn.inputs['Value']); L.new(rn.outputs['Result'], p.inputs['Roughness'])
    L.new(p.outputs['BSDF'], out.inputs['Surface'])
    return m

def mat_lid():
    m = bpy.data.materials.new('lid_gloss'); nt, N, L = nodes_of(m)
    out = N.new('ShaderNodeOutputMaterial')
    p = principled(N, **{'Base Color': (0.011, 0.011, 0.011, 1), 'Roughness': 0.34, 'Specular IOR Level': 0.5})
    # ~120 fine ribs on the side (<= 0.03 cm, barely visible under the wrap, per medidas.json)
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ')
    at = N.new('ShaderNodeMath'); at.operation = 'ARCTAN2'
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 60.0   # 120 ribs over 2pi
    sn = N.new('ShaderNodeMath'); sn.operation = 'SINE'
    L.new(tc.outputs['Object'], sep.inputs['Vector']); L.new(sep.outputs['Y'], at.inputs[0]); L.new(sep.outputs['X'], at.inputs[1])
    L.new(at.outputs['Value'], mul.inputs[0]); L.new(mul.outputs['Value'], sn.inputs[0])
    # only on the side: mask by z < top - corner
    lt = N.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = Y_TOP - RL - 0.05
    L.new(sep.outputs['Z'], lt.inputs[0])
    mk = N.new('ShaderNodeMath'); mk.operation = 'MULTIPLY'
    L.new(sn.outputs['Value'], mk.inputs[0]); L.new(lt.outputs['Value'], mk.inputs[1])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; bump.inputs['Distance'].default_value = 0.02
    L.new(mk.outputs['Value'], bump.inputs['Height']); L.new(bump.outputs['Normal'], p.inputs['Normal'])
    L.new(p.outputs['BSDF'], out.inputs['Surface'])
    return m

def mat_wrap():
    """clear shrink film: Principled specular layer (IOR 1.5, low roughness, faint milkiness) added over a
    Transparent BSDF weighted by (1 - Fresnel). A thin film does not bend light, and Transparent keeps shadow rays
    and the lid underneath lit without caustics. Wrinkle normals from stretched noise + voronoi crease lines."""
    m = bpy.data.materials.new('shrink_wrap'); nt, N, L = nodes_of(m)
    out = N.new('ShaderNodeOutputMaterial')
    p = principled(N, **{'Base Color': (0.0, 0.0, 0.0, 1), 'Roughness': 0.08, 'IOR': 1.5, 'Specular IOR Level': 0.6,
                         'Thin Film Thickness': 0.0})
    milk = principled(N, **{'Base Color': (0.5, 0.5, 0.52, 1), 'Roughness': 0.9, 'Specular IOR Level': 0.0})
    tr = N.new('ShaderNodeBsdfTransparent')
    fr = N.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.5
    inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 0.985
    L.new(fr.outputs['Fac'], inv.inputs[1])
    L.new(inv.outputs['Value'], tr.inputs['Color'])
    mixm = N.new('ShaderNodeMixShader'); mixm.inputs['Fac'].default_value = 0.05        # 5 % milky haze (the photos' lids read grey through the film)
    L.new(tr.outputs['BSDF'], mixm.inputs[1]); L.new(milk.outputs['BSDF'], mixm.inputs[2])
    add = N.new('ShaderNodeAddShader')
    L.new(mixm.outputs['Shader'], add.inputs[0]); L.new(p.outputs['BSDF'], add.inputs[1])
    L.new(add.outputs['Shader'], out.inputs['Surface'])
    # wrinkle normals
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 1.0, 5.0)                     # horizontal bands on the side
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.9; nz.inputs['Detail'].default_value = 3
    nz.inputs['Roughness'].default_value = 0.5; nz.inputs['Distortion'].default_value = 0.4
    L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    # creases: ridged noise (1 - |2n - 1|)^3 gives thin random crease lines instead of a cell pattern
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.7; n2.inputs['Detail'].default_value = 4
    n2.inputs['Roughness'].default_value = 0.55; n2.inputs['Distortion'].default_value = 1.2
    L.new(mp.outputs['Vector'], n2.inputs['Vector'])
    c1 = N.new('ShaderNodeMath'); c1.operation = 'MULTIPLY_ADD'; c1.inputs[1].default_value = 2.0; c1.inputs[2].default_value = -1.0
    L.new(n2.outputs['Fac'], c1.inputs[0])
    c2 = N.new('ShaderNodeMath'); c2.operation = 'ABSOLUTE'; L.new(c1.outputs['Value'], c2.inputs[0])
    c3 = N.new('ShaderNodeMath'); c3.operation = 'SUBTRACT'; c3.inputs[0].default_value = 1.0; L.new(c2.outputs['Value'], c3.inputs[1])
    c4 = N.new('ShaderNodeMath'); c4.operation = 'POWER'; c4.inputs[1].default_value = 4.0; L.new(c3.outputs['Value'], c4.inputs[0])
    hsum = N.new('ShaderNodeMath'); hsum.operation = 'MULTIPLY_ADD'; hsum.inputs[1].default_value = 0.5
    L.new(c4.outputs['Value'], hsum.inputs[0]); L.new(nz.outputs['Fac'], hsum.inputs[2])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.16; bump.inputs['Distance'].default_value = 0.04
    L.new(hsum.outputs['Value'], bump.inputs['Height']); L.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

LABEL_IMG = {}
def mat_label(pid):
    m = bpy.data.materials.new('label_' + pid); nt, N, L = nodes_of(m)
    out = N.new('ShaderNodeOutputMaterial')
    img = bpy.data.images.load(os.path.join(KIT, 'etiquetas', pid + '.png'), check_existing=True)
    img.colorspace_settings.name = 'sRGB'
    rim = bpy.data.images.load(os.path.join(KIT, 'etiquetas', pid + '-rim.png'), check_existing=True)
    rim.colorspace_settings.name = 'Non-Color'
    uvn = N.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'
    ti = N.new('ShaderNodeTexImage'); ti.image = img; ti.interpolation = 'Cubic'; ti.extension = 'REPEAT'
    tr = N.new('ShaderNodeTexImage'); tr.image = rim; tr.interpolation = 'Linear'; tr.extension = 'REPEAT'
    L.new(uvn.outputs['UV'], ti.inputs['Vector']); L.new(uvn.outputs['UV'], tr.inputs['Vector'])
    # satin paper: printed colour, roughness 0.42, faint coated sheen; paper fibre bump
    paper = principled(N, **{'Roughness': 0.42, 'Specular IOR Level': 0.5, 'Coat Weight': 0.12, 'Coat Roughness': 0.3})
    L.new(ti.outputs['Color'], paper.inputs['Base Color'])
    # blue-grey rim ink: metallic, thin-film iridescent, changes hue with view/light angle
    ink = principled(N, **{'Base Color': (0.42, 0.56, 0.78, 1), 'Metallic': 0.55, 'Roughness': 0.34,
                           'Thin Film Thickness': 380.0, 'Thin Film IOR': 1.55})
    tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 140
    nz.inputs['Detail'].default_value = 4
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.035; bump.inputs['Distance'].default_value = 0.005
    L.new(tc.outputs['Object'], nz.inputs['Vector']); L.new(nz.outputs['Fac'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], paper.inputs['Normal']); L.new(bump.outputs['Normal'], ink.inputs['Normal'])
    mfac = N.new('ShaderNodeMath'); mfac.operation = 'MULTIPLY'; mfac.inputs[1].default_value = 0.8
    L.new(tr.outputs['Color'], mfac.inputs[0])
    mix = N.new('ShaderNodeMixShader')
    L.new(mfac.outputs['Value'], mix.inputs['Fac']); L.new(paper.outputs['BSDF'], mix.inputs[1]); L.new(ink.outputs['BSDF'], mix.inputs[2])
    L.new(mix.outputs['Shader'], out.inputs['Surface'])
    return m

# --------------------------------------------------------------------------------------------------------- the tub
MATS = {}
def build_tub(pid, name='tub'):
    if not MATS:
        MATS['body'] = mat_body(); MATS['lid'] = mat_lid(); MATS['wrap'] = mat_wrap()
    root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root)
    parts = [
        revolve(name + '_body', body_profile(), 256, mat=MATS['body']),
        revolve(name + '_lid', lid_profile(), 256, mat=MATS['lid']),
        revolve(name + '_label', densify([(R + 0.012, L0), (R + 0.012, L1)], 0.5), 720, uv=True, mat=mat_label(pid)),
    ]
    wrap = revolve(name + '_wrap', wrap_profile(), 360, mat=MATS['wrap'], sharp_deg=80)
    wrinkle_shell(wrap)
    so = wrap.modifiers.new('film', 'SOLIDIFY'); so.thickness = 0.006; so.offset = 0
    parts.append(wrap)
    for o in parts: o.parent = root
    return root

# ------------------------------------------------------------------------------------------------- light + camera
def look_at(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

def area(name, loc, size, power, target=(0, 0, 5), shape='RECTANGLE', size_y=None, color=(1, 1, 1), spread=180, shadow=True):
    li = bpy.data.lights.new(name, 'AREA'); li.shape = shape; li.size = size
    li.use_shadow = shadow
    if size_y: li.size_y = size_y
    li.energy = power; li.color = color
    try: li.spread = math.radians(spread)
    except Exception: pass
    ob = bpy.data.objects.new(name, li); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; look_at(ob, target); ob.visible_camera = False
    return ob

def studio(world_strength=0.35):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputWorld'); bg = N.new('ShaderNodeBackground')
    env = N.new('ShaderNodeTexEnvironment')
    hdr = os.path.join(bpy.utils.system_resource('DATAFILES'), 'studiolights', 'world', 'studio.exr')
    env.image = bpy.data.images.load(hdr)
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.radians(110))
    L.new(tc.outputs['Generated'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], env.inputs['Vector'])
    L.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = world_strength
    # the HDRI's softboxes sit near the horizon and would throw long shadows across the shadow catcher: use it for
    # glossy reflections only (lid, shrink wrap, rims); diffuse sees a soft uniform dome (contact shadow only)
    amb = N.new('ShaderNodeBackground'); amb.inputs['Color'].default_value = (1, 1, 1, 1); amb.inputs['Strength'].default_value = 0.22
    lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixShader')
    gl = N.new('ShaderNodeMath'); gl.operation = 'MAXIMUM'
    L.new(lp.outputs['Is Glossy Ray'], gl.inputs[0]); L.new(lp.outputs['Is Transmission Ray'], gl.inputs[1])
    L.new(gl.outputs['Value'], mx.inputs['Fac'])
    L.new(amb.outputs['Background'], mx.inputs[1]); L.new(bg.outputs['Background'], mx.inputs[2])
    L.new(mx.outputs['Shader'], out.inputs['Surface'])
    # softboxes (cm): big key front-left, soft fill front-right, two tall strip rims behind, overhead box for the lid
    area('key', (-42, -50, 34), 34, 8800, size_y=46, target=(0, 0, 5.5))
    area('fill', (50, -40, 12), 40, 2200, size_y=40, target=(0, 0, 5), shadow=False)
    area('rim_l', (-38, 30, 9), 7, 2200, size_y=70, target=(0, 0, 5), shadow=False)
    area('rim_r', (40, 26, 9), 7, 2000, size_y=70, target=(0, 0, 5), shadow=False)
    area('top', (4, -14, 58), 46, 2600, size_y=30, target=(0, 0, 9))
    area('kick', (0, -60, 3), 60, 300, size_y=8, target=(0, 0, 3), shadow=False)
    area('back', (0, 70, 30), 60, 1800, size_y=30, target=(0, 0, 10.5), shadow=False)   # mirrored in the lid top        # low strip: separates base from shadow

def shadow_catcher(size=140):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    pl = bpy.context.active_object; pl.name = 'ground'
    pl.is_shadow_catcher = True
    return pl

def camera(loc, target, lens=85, sensor=36, fit='AUTO', shift=(0, 0)):
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; cd.sensor_width = sensor; cd.sensor_height = sensor; cd.sensor_fit = fit
    cd.shift_x, cd.shift_y = shift; cd.clip_start = 1; cd.clip_end = 2000
    ob = bpy.data.objects.new('cam', cd); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; look_at(ob, target); bpy.context.scene.camera = ob
    return ob

def res(w, h, samples):
    sc = bpy.context.scene
    sc.render.resolution_x = int(w * SCALE); sc.render.resolution_y = int(h * SCALE)
    sc.render.resolution_percentage = 100
    sc.cycles.samples = SAMPLES or samples

def render_to(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True)
    print(f'[bake] {os.path.relpath(path, OUT)}  {time.time() - t:.1f}s', flush=True)
    return time.time() - t

# camera used by turntable / hero: 3/4-height product view, slightly from above (lid top reads as a thin ellipse)
TT_CAM = dict(loc=(0, -66, 16.5), target=(0, 0, 5.45), lens=140)
TT_W, TT_H = 720, 900

# ----------------------------------------------------------------------------------------------------------- modes
log = {'mode': MODE, 'ids': SEL, 'renders': []}

def per_product(fn):
    for pid in SEL:
        reset(); studio()
        root = build_tub(pid)
        fn(pid, root)

if MODE in ('test', 'turntable', 'hero'):
    def go(pid, root):
        shadow_catcher(); camera(**TT_CAM)
        if MODE == 'test':
            res(TT_W // 2, TT_H // 2, 40)
            log['renders'].append(render_to(os.path.join(OUT, 'test', f'{pid}.png')))
        elif MODE == 'hero':
            res(TT_W * 2, TT_H * 2, 96)
            for k, tag in ((0, 'frente'), (18, 'reverso')):
                root.rotation_euler.z = -math.radians(k * 10)
                log['renders'].append(render_to(os.path.join(OUT, 'hero', f'{pid}-{tag}.png')))
        else:
            res(TT_W, TT_H, 72)
            for k in range(FRAMES):
                root.rotation_euler.z = -math.radians(k * 360 / FRAMES)
                log['renders'].append(render_to(os.path.join(OUT, 'tt', pid, f'{k:02d}.png')))
    per_product(go)

elif MODE == 'foto':
    # each product's reference-photo camera (pinhole f = 2795 px on a 3024 x 4032 portrait frame); render a crop
    def go(pid, root):
        cam = M['medicion']['camaras_foto'][pid]
        d, hgt, pitch, roll = cam['distancia'], cam['altura'], cam['pitch'], cam['roll']
        # the photographed Electrolitos tub was the taller one; at 10.5 cm ours sits lower in that frame: fine for comparar
        cy = hgt
        tgt = (0, 0, cy + d * math.tan(math.radians(pitch)))
        ob = camera((0, -d, cy), tgt, lens=2795 / 4032 * 36, sensor=36, fit='VERTICAL')   # Blender clamps sensor <= 100 mm
        ob.rotation_euler.rotate_axis('Z', math.radians(ROLL_SIGN * roll))
        res(1134, 1512, 96)          # 37.5 % of the iPhone frame; the tub fills the middle
        # hide nothing; neutral grey background composited later (film transparent)
        log['renders'].append(render_to(os.path.join(OUT, 'foto', f'{pid}.png')))
    per_product(go)

elif MODE == 'card':
    def go(pid, root):
        shadow_catcher()
        camera(loc=(0, -60, 20), target=(0, 0, 5.0), lens=158)
        root.rotation_euler.z = math.radians(-10)       # a hint of 3/4: the wordmark side turns towards the light
        res(600, 640, 80)
        log['renders'].append(render_to(os.path.join(OUT, 'card', f'{pid}.png')))
    per_product(go)

elif MODE == 'lineup':
    reset(); studio(world_strength=0.4)
    gap = 9.0 + 2.2
    yaw = {-1.5: 14, -0.5: 5, 0.5: -5, 1.5: -14}
    for k, pid in enumerate(IDS):
        x = (k - 1.5) * gap
        root = build_tub(pid, name='tub_' + pid)
        root.location.x = x
        root.rotation_euler.z = math.radians(yaw[k - 1.5])
    shadow_catcher()
    # broaden the key/fill for a wider set
    for nm in ('key', 'fill', 'top'):
        o = bpy.data.objects[nm]; o.data.size *= 1.6; o.data.energy *= 2.0; o.location *= 1.25; look_at(o, (0, 0, 5))
    for nm, x in (('rim_l', -1), ('rim_r', 1)):
        o = bpy.data.objects[nm]; o.location.x = x * 60; o.location.y = 34; o.data.energy *= 1.6; look_at(o, (x * 15, 0, 5))
    camera(loc=(0, -112, 24), target=(0, 0, 4.9), lens=84)
    res(2400, 1000, 96)
    log['renders'].append(render_to(os.path.join(OUT, 'lineup', 'lineup.png')))

log['total_s'] = round(time.time() - t_start, 1)
log['render_s'] = round(sum(log['renders']), 1)
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, f'log-{MODE}.json'), 'w') as f: json.dump(log, f)
print(f'[bake] {MODE}: {len(log["renders"])} renders, render {log["render_s"]}s, wall {log["total_s"]}s', flush=True)
