# Label layout shared by the build scripts. All coordinates are label pixels on the 4096 x 1115 unwrapped label
# (u = x / 4096, front design centre at x = 2048; y = 0 is the label's top edge). See ../medidas.md.
W, H = 4096, 1144          # 28.27 cm x 7.90 cm (medidas.md)
YELLOW = '#FCEF00'
INK = '#161616'
RIM = '#8C9DAF'            # blue-grey offset rim (white-balanced from the photos; reads metallic-blue in warm light)
PANEL = (112, 114, 116, .70)   # translucent grey of the back panels (rgba)
IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry']

# Back panels: rounded rects (x0, y0, x1, y1, radius), detected on referencias/<id>-tira.jpg (rows/columns with no
# yellow, herramientas/README) and rounded by eye. Colageno/Berry print the table and the ingredients on one panel.
PANELS = {
    'creatina': {
        'tabla': (305, 108, 1247, 638, 24), 'ingred': (305, 662, 1247, 792, 22), 'lote': (305, 821, 1247, 1088, 26),
        'instr': (3200, 105, 4005, 865, 26), 'hecho': (3186, 892, 4004, 1102, 26)},
    'colageno': {
        'tabla': (330, 60, 1225, 870, 24), 'lote': (330, 893, 1225, 1092, 26),
        'instr': (3135, 65, 4055, 851, 26), 'hecho': (3140, 894, 4045, 1072, 26)},
    'colageno-berry': {
        'tabla': (300, 79, 1260, 729, 24), 'lote': (300, 750, 1260, 1104, 26),
        'instr': (3130, 103, 4060, 903, 26), 'hecho': (3150, 932, 4010, 1095, 26)},
    'electrolitos': {
        'tabla': (290, 106, 1282, 661, 24), 'ingred': (290, 685, 1282, 858, 22), 'lote': (295, 884, 1282, 1091, 26),
        'instr': (3190, 111, 4060, 868, 26), 'hecho': (3214, 908, 4060, 1083, 26)},
}


# elements the photo-fit could not find (hidden, blurred or off-photo) -- placed by hand on the grids of referencias/
MANUAL = {
    'creatina': {'badge_o': dict(font='arialb', text='PORCIONES', size=36, sx=.98, x=2512, y=203, cls='white', outline=True)},
    'electrolitos': {'sub1': dict(font='tina', text='MEZCLA DE ELECTROLITOS', size=36, sx=1.05, x=1486, y=718, cls='yellow'),
                     # flavour, measured on referencias/electrolitos-tira.jpg: red ink spans x 2217-2670, caps from
                     # y 634/697 (left) to 616/668 (right) -> baseline tilted ~3.5 deg up to the right. The photo-fit
                     # (ajuste.json) set it level, too low and against the L's descender; set here, a touch larger for
                     # legibility at card size, clear of the name glyphs, with a dark outline (rot in degrees, about
                     # the pen origin; outline = stroke width in label px; plate = width of the black backing stroke
                     # drawn under the name, which closes the holes the trace left in the slab under the red letters)
                     # bold = extra same-colour stroke that thickens the thin brush strokes (legible at card size);
                     # track = letter-spacing in font px, so the thickened letters stay apart
                     'citrus': dict(font='tina', text='CITRUS PUNCH', size=104, sx=.78, x=2242, y=708, rot=-3.5, outline=14,
                                    bold=2.5, track=6, plate=58, cls='red')},
    'colageno': {
        'fig1': dict(font='arialb', text='5g', size=64, sx=1.0, x=1470, y=688, cls='white'),
        'sub1a': dict(font='tina', text='COLÁGENO', size=44, sx=1.0, x=1418, y=733, cls='yellow'),
        'sub1b': dict(font='tina', text='HIDROLIZADO', size=44, sx=1.0, x=1422, y=772, cls='yellow'),
        'fig3': dict(font='arialb', text='300µg', size=70, sx=1.0, x=2068, y=715, cls='white'),
        'rib2': dict(font='arialb', text='A BASE DE COLÁGENO HIDROLIZADO', size=43.5, sx=1.01, x=1640, y=950, cls='white'),
        'badge_n': dict(font='arialb', text='30', size=118, sx=1.0, x=2552, y=116, cls='white'),
        'badge_o': dict(font='arialb', text='PORCIONES', size=34, sx=1.0, x=2527, y=180, cls='white', outline=True)},
    'colageno-berry': {
        'fig1': dict(font='arialb', text='5g', size=64, sx=1.0, x=1470, y=700, cls='white'),
        'sub1a': dict(font='tina', text='COLÁGENO', size=44, sx=1.0, x=1420, y=752, cls='yellow'),
        'sub1b': dict(font='tina', text='HIDROLIZADO', size=44, sx=1.0, x=1424, y=790, cls='yellow'),
        'fig3': dict(font='arialb', text='300µg', size=70, sx=1.0, x=2060, y=745, cls='white'),
        'sub3': dict(font='tina', text='BIOTINA', size=44, sx=1.1, x=2084, y=800, cls='yellow'),
        'sabor': dict(font='tina', text='SABOR:', size=44, sx=1.0, x=2488, y=690, cls='yellow'),
        'rib2': dict(font='arialb', text='A BASE DE COLAGENO HIDROLIZADO', size=46.9, sx=.98, x=1612, y=980, cls='white'),
        'badge_n': dict(font='arialb', text='30', size=118, sx=1.0, x=2552, y=116, cls='white'),
        'badge_o': dict(font='arialb', text='PORCIONES', size=34, sx=1.0, x=2527, y=180, cls='white', outline=True)},
}
