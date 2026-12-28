import Link from 'next/link'
import { Acces } from '@/components/Acces'

export default function NoTrobada() {
  return (
    <Acces titol="No trobem esta pàgina" sub="Pot ser que l'enllaç estiga mal escrit o que la colla tinga el perfil privat.">
      <Link href="/" className="boto">Anar a l'inici</Link>
    </Acces>
  )
}
