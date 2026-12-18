import { Link } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";
import { ChevronDownIcon, FileTextIcon, LockIcon, SettingsIcon, TagIcon, UsersIcon } from "../components/icons";

const items = [
  { to: "/servicos", label: "Serviços e valores", desc: "Tipos de atendimento, duração e preço padrão", icon: TagIcon },
  { to: "/perfil", label: "Meus dados profissionais", desc: "Nome, CPF, Crefito e endereço usados nos recibos", icon: UsersIcon },
  { to: "/privacidade", label: "Privacidade e LGPD", desc: "Como os dados dos pacientes são protegidos", icon: LockIcon },
  { to: "/configuracoes", label: "Configurações", desc: "PIN, bloqueio automático, lembretes e backup", icon: SettingsIcon },
];

export function More() {
  return (
    <div className="stack">
      <PageHeader title="Mais" />
      <div className="card" style={{ padding: 0 }}>
        {items.map((item) => (
          <Link key={item.to} to={item.to} className="list-item" style={{ padding: "14px 16px" }}>
            <div className="row" style={{ gap: 12 }}>
              <item.icon width={20} height={20} style={{ color: "var(--wine)" }} />
              <div>
                <p style={{ fontWeight: 600 }}>{item.label}</p>
                <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>{item.desc}</p>
              </div>
            </div>
            <ChevronDownIcon style={{ transform: "rotate(-90deg)", width: 18, height: 18, color: "var(--ink-faint)" }} />
          </Link>
        ))}
      </div>
      <div className="row" style={{ justifyContent: "center", gap: 8, color: "var(--ink-faint)", fontSize: 12 }}>
        <FileTextIcon width={14} height={14} /> Léon Gusmão Fisioterapia · versão 1.0
      </div>
    </div>
  );
}
