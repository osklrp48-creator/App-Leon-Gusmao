import { PageHeader } from "../components/PageHeader";

const items: [string, string][] = [
  [
    "Onde ficam os dados",
    "Na nuvem do Supabase, num banco Postgres criptografado, na região de São Paulo. A conexão com o app é sempre criptografada (HTTPS).",
  ],
  [
    "Quem pode ver",
    "Só a conta do Léon. Cada registro é amarrado à conta que o criou e o banco recusa qualquer leitura de outra conta (Row Level Security).",
  ],
  [
    "No celular",
    "O app pede um PIN ao abrir e de novo depois de alguns minutos em segundo plano. Os lembretes guardam no aparelho só o nome do paciente e o horário; o prontuário não fica salvo no celular.",
  ],
  [
    "Consentimento",
    "Dados de saúde são dados sensíveis (LGPD, art. 11). Registre na ficha que o paciente ou responsável autorizou o registro para o acompanhamento fisioterapêutico.",
  ],
  [
    "Direitos do paciente",
    "Se o paciente pedir uma cópia, use “Exportar prontuário em PDF” na ficha dele. Para correção, edite o cadastro. Para exclusão, use “Apagar paciente e todos os dados”, lembrando do prazo de guarda do prontuário exigido pelo COFFITO.",
  ],
  [
    "Boas práticas",
    "Não compartilhe a senha da conta, use o PIN, mantenha o iPhone com bloqueio de tela e evite mandar dados clínicos por WhatsApp. Faça um backup periódico em Configurações.",
  ],
];

export function Privacy() {
  return (
    <div className="stack">
      <PageHeader title="Privacidade e LGPD" back />
      {items.map(([title, text]) => (
        <div className="card" key={title}>
          <h3 style={{ fontSize: 16 }}>{title}</h3>
          <p style={{ fontSize: 13.5, color: "var(--ink-soft)", marginTop: 6 }}>{text}</p>
        </div>
      ))}
    </div>
  );
}
