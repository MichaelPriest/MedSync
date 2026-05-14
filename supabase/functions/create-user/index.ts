import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { email, password, nome_completo, cargo, telefone, role, tenant_id } = await req.json()
    
    // Validar dados obrigatórios
    if (!email || !password || !tenant_id) {
      return new Response(
        JSON.stringify({ error: 'Email, senha e tenant são obrigatórios' }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400 
        }
      )
    }
    
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    
    console.log('📧 Criando usuário:', email)
    
    // Criar usuário no Auth
    const { data: user, error: userError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { 
        nome_completo, 
        cargo, 
        telefone, 
        role,
        tenant_id 
      }
    })
    
    if (userError) {
      console.error('Erro ao criar usuário:', userError)
      return new Response(
        JSON.stringify({ error: userError.message }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400 
        }
      )
    }
    
    console.log('✅ Usuário criado:', user.user.id)
    
    // Criar perfil no banco (se o trigger não funcionar)
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: user.user.id,
        tenant_id: tenant_id,
        email: email,
        nome_completo: nome_completo,
        cargo: cargo,
        telefone: telefone,
        role: role || 'usuario',
        status: 'ativo'
      })
    
    if (profileError) {
      console.error('Erro ao criar perfil:', profileError)
      // Não falha, apenas loga o erro
    }
    
    const response = {
      success: true,
      user: {
        id: user.user.id,
        email: user.user.email
      }
    }
    
    console.log('📤 Enviando resposta:', response)
    
    return new Response(
      JSON.stringify(response),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )
    
  } catch (error) {
    console.error('Erro na função:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    )
  }
})
