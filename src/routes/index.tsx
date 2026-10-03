import { createFileRoute } from '@tanstack/react-router'

import s from './index.module.css'

export const Route = createFileRoute('/')({ component: Home })

// Placeholder until the homepage from the prototype (round-3 C) is ported — see docs/decisions.md
function Home() {
  return (
    <main className={s.page}>
      <img className={s.logo} src="/brand/logo.png" alt="Perfect Genlabs" width={153} height={42} />
      <h1 className={s.title}>
        Cuatro botes. <span>Todo a la vista.</span>
      </h1>
      <ul className={s.names} aria-label="Productos">
        <li>Creatina</li>
        <li>Electrolitos</li>
        <li>Colágeno</li>
        <li>Colágeno Berry</li>
      </ul>
      <p className={s.lead}>Sitio en construcción. Suplementos alimenticios · San Pedro Garza García, N. L.</p>
      <p className="leyenda">
        Este producto no es un medicamento. El consumo de este producto es responsabilidad de quien lo recomienda y de
        quien lo usa.
      </p>
    </main>
  )
}
