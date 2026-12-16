# Correção de abertura de anexos privados

> **Estado documental — 30/10/2026:** Registro de correção de abertura de arquivos; manter como histórico técnico. O bucket `anexos` permanece privado e acessível por URL assinada; não reverter o controle de acesso para contornar o bloqueador de pop-up. [Índice de documentação](README.md).
>
> **Rastreabilidade:** `src/lib/supabase/client.js` e `src/services/anexosService.js`.

O bucket `anexos` permanece privado. A abertura usa URL assinada temporária.

## Problema

`abrirAnexoPrivado()` aguardava `createSignedUrl()` antes de chamar `window.open()`. Navegadores podem bloquear essa chamada porque ela já não ocorre diretamente no gesto do usuário.

## Correção

A nova aba é aberta de forma síncrona no clique do usuário e permanece vazia enquanto a URL assinada é criada. Em seguida, a aba é redirecionada para a URL temporária. Se a geração falhar, a aba vazia é fechada e o erro continua sendo propagado para a tela exibir a mensagem existente.

Nenhum arquivo é tornado público e nenhum registro de anexo é alterado.


## Complemento de revisão — 16/12/2026

Não incluir URLs assinadas reais em documentação, logs públicos ou screenshots. Preservar privacidade do bucket durante recuperação de arquivos por hash.
