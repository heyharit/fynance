import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Zap, Eye, EyeOff, AlertCircle } from 'lucide-react'

export function Signup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    if (password.length < 6) {
      setError("Password must be at least 6 characters.")
      return
    }
    
    setLoading(true)

    try {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) throw error
      navigate('/app')
    } catch (err: any) {
      setError(err.message || 'Failed to sign up. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center items-center p-6 selection:bg-primary/30">
      <div className="w-full max-w-xl space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        
        <div className="space-y-4">
          <Link to="/" className="text-sm font-bold text-muted-foreground uppercase tracking-widest hover:text-foreground transition-colors">
            ← Back to Home
          </Link>
          <h1 className="text-6xl font-black tracking-tighter text-foreground">SIGN UP<span className="text-primary">.</span></h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8 bg-card border border-border p-8 md:p-12 shadow-2xl">
          {error && (
            <div className="flex items-center gap-3 p-4 bg-destructive/10 border border-destructive/50 text-destructive font-medium text-sm">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <p>{error}</p>
            </div>
          )}
          
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Email Address</label>
              <Input 
                type="email" 
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-16 text-xl px-6 bg-background border-border focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-foreground/50 transition-all"
              />
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Password</label>
              </div>
              <div className="relative">
                <Input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-16 text-xl px-6 pr-14 bg-background border-border focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-foreground/50 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6 pt-4">
            <Button type="submit" disabled={loading} className="w-full h-16 bg-primary text-primary-foreground font-black text-xl tracking-widest uppercase hover:bg-primary/90">
              {loading ? 'Creating...' : 'Create Account'} <Zap className="ml-3 h-6 w-6" />
            </Button>
            
            <p className="text-center text-sm font-medium text-muted-foreground">
              Already have an account?{' '}
              <Link to="/login" className="text-foreground font-bold hover:text-primary transition-colors hover:underline underline-offset-4">
                Log in here
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
