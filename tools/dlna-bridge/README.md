# MedSync DLNA Bridge (local)

> **Estado documental — 30/10/2026:** Guia do componente **local** de descoberta/controle DLNA da Clínica. A execução depende de máquina na rede da TV, não do servidor Vercel. Token e origens confiáveis são obrigatórios; não expor o bridge na internet. [Índice de documentação](../../docs/README.md).
>
> **Rastreabilidade:** `tools/dlna-bridge/server.mjs` e o script `npm run dlna:bridge`.

O painel web não pode descobrir dispositivos DLNA diretamente: navegadores bloqueiam SSDP/UDP e o Render não está na rede local da clínica. Este componente Node.js roda no computador que está na mesma rede da TV e faz a descoberta UPnP/SSDP e os comandos AVTransport.

## Requisitos

- Node.js 24 (mesma versão usada pelo projeto).
- Computador e receptor/TV na mesma rede local.
- Firewall permitindo conexões de entrada na porta TCP 47831 em rede privada e SSDP/UDP 1900.
- Receptor com UPnP AVTransport / DLNA MediaRenderer habilitado.

## Iniciar no Windows

Abra o PowerShell na pasta do repositório:

```powershell
node .\tools\dlna-bridge\server.mjs
```

Copie a chave de pareamento mostrada no terminal e informe-a em **Clínica → Transmitir mídia (DLNA)**. A chave é aleatória a cada inicialização; não a compartilhe. A interface acessa o componente em `http://127.0.0.1:47831`.

Para manter uma chave fixa entre reinicializações, configure a variável de ambiente `MEDSYNC_DLNA_TOKEN` antes de iniciar. Se a aplicação web for servida por outra origem, informe as origens exatas separadas por vírgula em `MEDSYNC_DLNA_ALLOWED_ORIGINS` (por exemplo, a URL de homologação autorizada). Não exponha a porta do componente à internet nem execute em uma rede pública.

## Uso e limitações

1. Abra o componente no computador da clínica e permita a rede privada no firewall.
2. Na interface, informe a chave e clique em **Buscar dispositivos**.
3. Selecione uma TV/receptor, escolha um arquivo local de áudio, imagem ou vídeo e clique em **Transmitir via DLNA**.
4. O arquivo fica temporariamente no diretório temporário do sistema e é servido na rede local para que a TV possa acessá-lo. Remova arquivos temporários após o uso/feche o processo e limpe a pasta temporária `medsync-dlna-media` quando não precisar mais deles.

O formato/codecs aceitos dependem do receptor. O componente envia comandos UPnP AVTransport; não é possível garantir compatibilidade com todos os modelos. Ele não transmite conteúdo protegido por DRM.

**Espelhamento de tela:** DLNA não é protocolo de espelhamento do desktop. A página oferece uma pré-visualização de captura do navegador, mas não envia essa captura à TV. Para espelhamento real, use Miracast (Windows + K), AirPlay ou o recurso do fabricante/receptor. Não anunciamos a pré-visualização como transmissão DLNA.

## Segurança

- Os endpoints de descoberta, upload e controle exigem uma chave local aleatória.
- A rota de mídia não exige a chave porque TVs DLNA não fornecem cabeçalhos personalizados; seu identificador é aleatório e o acesso deve permanecer restrito à LAN.
- O componente escuta em todas as interfaces para permitir que a TV busque a mídia. Restrinja a porta no firewall a redes privadas confiáveis.
- Não transmita prontuários, documentos de pacientes ou outras informações clínicas em TVs de áreas públicas.
