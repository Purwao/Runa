import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Cloud, LogOut } from "lucide-react"
import App from "../App"
import { cloudConfigured, installCloudAPI, readCloudSession, restoreCloudSessionFromAuthCallback, signIn, signOut, signUp } from "../services/cloudApi"

export function CloudGate({ children }: { children?: ReactNode }) {
  const [desktop] = useState(() => Boolean(window.RunaAPI))
  const [localAPI] = useState(() => window.RunaAPI)
  const localDesktop = desktop && !cloudConfigured
  const [session, setSession] = useState(() => {
    const current = readCloudSession()
    if (current && (!window.RunaAPI || cloudConfigured)) installCloudAPI(current)
    return current
  })
  const [checking, setChecking] = useState(true)
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState("")

  useEffect(() => {
    let active = true
    if (localDesktop) {
      setChecking(false)
      return () => { active = false }
    }

    const initializeSession = async () => {
      try {
        const callbackSession = await restoreCloudSessionFromAuthCallback()
        const current = callbackSession ?? readCloudSession()
        if (current && active) {
          installCloudAPI(current)
          setSession(current)
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Email confirmation could not finish. Please sign in again.")
      } finally {
        if (active) setChecking(false)
      }
    }

    void initializeSession()
    return () => { active = false }
  }, [localDesktop])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError("")
    setMessage("")
    try {
      if (creatingAccount) {
        const created = await signUp(email.trim(), password)
        if (!created.access_token) {
          setMessage("Check your email to confirm your account, then sign in here.")
          setCreatingAccount(false)
        } else {
          installCloudAPI(created)
          setSession(created)
        }
      } else {
        const signedIn = await signIn(email.trim(), password)
        installCloudAPI(signedIn)
        setSession(signedIn)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  const importDesktopData = async () => {
    if (!localAPI?.localData?.exportAll) return
    setImporting(true)
    setImportMessage("")
    try {
      const backup = await localAPI.localData.exportAll()
      const categories = JSON.parse(localStorage.getItem("runa:task-categories") || '["General"]')
      const assignments = JSON.parse(localStorage.getItem("runa:task-category-assignments") || "{}")
      const importDesktop = window.RunaAPI.localData?.importDesktop
      if (!importDesktop) throw new Error("Desktop import is unavailable in this build.")
      const result = await importDesktop(backup, { categories, assignments })
      setImportMessage(result.message)
      if (result.imported) window.setTimeout(() => window.location.reload(), 1400)
    } catch (cause) {
      setImportMessage(cause instanceof Error ? cause.message : "Desktop data could not be imported.")
    } finally {
      setImporting(false)
    }
  }

  if (localDesktop) return children ?? <App />
  if (!cloudConfigured) {
    return <main className="cloud-gate"><section className="cloud-gate-card"><Cloud size={22} /><h1>Connect Runa to its cloud database</h1><p>Add your Supabase project URL and public anon key to the deployment environment as <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then deploy again.</p><p>Your Groq secret belongs in the Supabase Edge Function settings, never in a <code>VITE_</code> variable.</p></section></main>
  }
  if (checking) return <main className="cloud-gate"><p>Connecting to Runa…</p></main>
  if (session) {
    return <>
      {children ?? <App />}
      <div className="cloud-account-tools">
        {localAPI?.localData?.exportAll && <button type="button" onClick={() => void importDesktopData()} disabled={importing} className="cloud-import-button">{importing ? "Importing…" : "Import desktop data"}</button>}
        <button className="cloud-signout" type="button" onClick={() => { signOut(); setSession(null) }} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
      </div>
      {importMessage && <p className="cloud-import-message" role="status">{importMessage}</p>}
    </>
  }

  return <main className="cloud-gate">
    <form className="cloud-gate-card" onSubmit={(event) => void submit(event)}>
      <Cloud size={22} />
      <h1>{creatingAccount ? "Create your Runa account" : "Welcome back"}</h1>
      <p>Your journals, tasks, and calendar stay synced across your devices.</p>
      <label>Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Password<input type="password" autoComplete={creatingAccount ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      {error && <p className="cloud-gate-error" role="alert">{error}</p>}
      {message && <p className="cloud-gate-message" role="status">{message}</p>}
      <button type="submit" disabled={busy}>{busy ? "Please wait…" : creatingAccount ? "Create account" : "Sign in"}</button>
      <button type="button" className="cloud-gate-switch" onClick={() => { setCreatingAccount((value) => !value); setMessage(""); setError("") }}>
        {creatingAccount ? "Already have an account? Sign in" : "New to Runa? Create an account"}
      </button>
    </form>
  </main>
}
