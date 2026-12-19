import { useState } from "react";
import { AUTH_ERROR_KEY, isCloudConfigured, supabase } from "../../lib/supabaseClient";
import { seedDefaultServices } from "../../lib/cloudRepo";
import { AlertTriangleIcon } from "../../components/icons";

export function AuthGate() {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(() => {
    // Link de redefinição vencido ou já usado.
    const linkError = sessionStorage.getItem(AUTH_ERROR_KEY);
    if (!linkError) return "";
    sessionStorage.removeItem(AUTH_ERROR_KEY);
    return /expired|invalid/i.test(linkError)
      ? "O link de redefinição venceu ou já foi usado. Peça um novo em “Esqueci minha senha”."
      : linkError;
  });
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isCloudConfigured) {
    return (
      <div className="pin-screen" style={{ gap: 18 }}>
        <AlertTriangleIcon width={30} height={30} style={{ color: "#f0c04b" }} />
        <h1 style={{ fontSize: 20, textAlign: "center" }}>Banco de dados não configurado</h1>
        <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 13.5, textAlign: "center", maxWidth: 320 }}>
          As variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> ainda
          não foram definidas nas configurações do projeto (Vercel &gt; Environment Variables).
          Configure-as e faça um novo deploy para continuar.
        </p>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (mode === "forgot") {
      if (!email.trim()) {
        setError("Informe o e-mail da sua conta.");
        return;
      }
      setLoading(true);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/`,
      });
      setLoading(false);
      if (resetError) {
        setError(traduzErro(resetError.message));
        return;
      }
      setInfo(
        "Se este e-mail tiver uma conta, enviamos um link para criar uma nova senha. Abra o e-mail neste aparelho (veja também o spam)."
      );
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Informe um e-mail válido e uma senha com pelo menos 6 caracteres.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error: signUpError, data } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) {
          setError(traduzErro(signUpError.message));
          return;
        }
        if (!data.session) {
          setInfo(
            "Conta criada! Verifique seu e-mail para confirmar o cadastro e depois volte aqui para entrar."
          );
          setMode("signin");
        } else {
          await seedDefaultServices();
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(traduzErro(signInError.message));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pin-screen" style={{ justifyContent: "flex-start", paddingTop: 64, gap: 20 }}>
      <img src="/brand/logo-fundo-escuro.png" alt="Léon Gusmão Fisioterapeuta" style={{ height: 72 }} />
      <div className="stack" style={{ alignItems: "center", gap: 6 }}>
        <h1>{mode === "signin" ? "Entrar" : mode === "signup" ? "Criar conta" : "Esqueci minha senha"}</h1>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, textAlign: "center", maxWidth: 300 }}>
          {mode === "signin"
            ? "Use o mesmo e-mail e senha em todos os seus aparelhos para ver os mesmos dados."
            : mode === "signup"
              ? "Crie a conta uma vez. Nos outros aparelhos, use a opção “Entrar” com este mesmo e-mail e senha."
              : "Informe o e-mail da sua conta. Você vai receber um link para criar uma senha nova."}
        </p>
      </div>

      <form onSubmit={submit} className="stack" style={{ width: "100%", maxWidth: 300 }}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-mail"
          autoCapitalize="none"
          autoComplete="email"
          style={inputStyle}
        />
        {mode !== "forgot" && (
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Senha (mín. 6 caracteres)"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            style={inputStyle}
          />
        )}
        {mode === "signin" && (
          <button
            type="button"
            onClick={() => {
              setMode("forgot");
              setError("");
              setInfo("");
            }}
            style={{ alignSelf: "flex-end", background: "transparent", border: "none", color: "#7CC4B8", fontSize: 13, fontWeight: 600, padding: 0 }}
          >
            Esqueci minha senha
          </button>
        )}
        {error && <p style={{ color: "#f4b8c6", fontSize: 13 }}>{error}</p>}
        {info && <p style={{ color: "#bfe3c9", fontSize: 13 }}>{info}</p>}
        <button className="btn btn-block" style={{ background: "#fff", color: "#0B2F2A" }} type="submit" disabled={loading}>
          {loading ? "Aguarde..." : mode === "signin" ? "Entrar" : mode === "signup" ? "Criar conta" : "Enviar link"}
        </button>
      </form>

      <button
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError("");
          setInfo("");
        }}
        style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.75)", fontSize: 13 }}
      >
        {mode === "signin" ? "Ainda não tenho conta — criar" : mode === "signup" ? "Já tenho conta — entrar" : "Voltar para entrar"}
      </button>
    </div>
  );
}

function traduzErro(message: string): string {
  if (message.includes("Invalid login credentials")) return "E-mail ou senha incorretos.";
  if (message.includes("User already registered")) return "Este e-mail já tem uma conta — use “Entrar”.";
  if (message.includes("Password should be at least")) return "A senha precisa ter pelo menos 6 caracteres.";
  if (message.includes("Signups not allowed")) return "Novos cadastros estão desativados. Use “Entrar”.";
  if (/rate limit|security purposes/i.test(message)) return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  return message;
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "13px 14px",
  borderRadius: 10,
  border: "1.5px solid rgba(255,255,255,0.3)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
};
