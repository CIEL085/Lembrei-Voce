import { redirect } from 'next/navigation'

// O salário agora é uma entrada fixa (dia 1, dia 20...) em Bancos e fixos.
export default function SalarioPage() {
  redirect('/dashboard/bancos#fixos')
}
