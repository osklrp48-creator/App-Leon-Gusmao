import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";

export function NewPassword() {
  const { finishRecovery, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) {
      setError(
        updateError.message.includes("different from the old")
          ? "A nova senha precisa ser diferente da anterior."
          : updateError.message
      );
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <div className="pin-screen" style={{ gap: 18 }}>
        <img src="/brand/logo-fundo-escuro.png" alt="Léon Gusmão Fisioterapeuta" style={{ height: 72 }} />
        <h1 style={{ textAlign: "center" }}>Senha alterada</h1>
        <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 13.5, textAlign: "center", maxWidth: 300 }}>
          Pronto! Use a nova senha para entrar no app em qualquer aparelho. Se você instalou o app na
          Tela de Início, abra pelo ícone e entre com a nova senha.
        </p>
        <button className="btn btn-block" style={{ background: "#fff", color: "#0B2F2A", maxWidth: 300 }} onClick={finishRecovery}>
          Continuar
        </button>
      </div>
    );
  }

  return (
    <div className="pin-screen" style={{ justifyContent: "flex-start", paddingTop: 64, gap: 20 }}>
      <img src="/brand/logo-fundo-escuro.png" alt="Léon Gusmão Fisioterapeuta" style={{ height: 72 }} />
      <div className="stack" style={{ alignItems: "center", gap: 6 }}>
        <h1>Criar nova senha</h1>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, textAlign: "center", maxWidth: 300 }}>
          Escolha uma senha nova para a sua conta.
        </p>
      </div>
      <form onSubmit={submit} className="stack" style={{ width: "100%", maxWidth: 300 }}>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nova senha (mín. 6 caracteres)"
          autoComplete="new-password"
          style={inputStyle}
          autoFocus
        />
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repita a nova senha"
          autoComplete="new-password"
          style={inputStyle}
        />
        {error && <p style={{ color: "#f4b8c6", fontSize: 13 }}>{error}</p>}
        <button className="btn btn-block" style={{ background: "#fff", color: "#0B2F2A" }} type="submit" disabled={loading}>
          {loading ? "Salvando..." : "Salvar nova senha"}
        </button>
      </form>
      <button
        onClick={async () => {
          finishRecovery();
          await signOut();
        }}
        style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.75)", fontSize: 13 }}
      >
        Cancelar
      </button>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "13px 14px",
  borderRadius: 10,
  border: "1.5px solid rgba(255,255,255,0.3)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
};
