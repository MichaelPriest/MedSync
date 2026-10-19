# Correção de abertura de anexos privados

O bucket `anexos` permanece privado. A abertura usa URL assinada temporária.

## Problema

`abrirAnexoPrivado()` aguardava `createSignedUrl()` antes de chamar `window.open()`. Navegadores podem bloquear essa chamada porque ela já não ocorre diretamente no gesto do usuário.

## Correção

A nova aba é aberta de forma síncrona no clique do usuário e permanece vazia enquanto a URL assinada é criada. Em seguida, a aba é redirecionada para a URL temporária. Se a geração falhar, a aba vazia é fechada e o erro continua sendo propagado para a tela exibir a mensagem existente.

Nenhum arquivo é tornado público e nenhum registro de anexo é alterado.
