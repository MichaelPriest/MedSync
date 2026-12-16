# Upload Nota Fiscal V2

A tela `/conciliacao/upload-nota-fiscal/:id` mantém o padrão visual do MedSync e passa a tratar criação e edição da NFS-e no mesmo fluxo.

## Regras principais

- NF existente abre em modo de visualização e só altera dados após `Editar NF`.
- Cancelar edição restaura o snapshot persistido.
- O upload usa o bucket privado `anexos` via `uploadAnexoPrivado`; não usar `getPublicUrl()`.
- Sem novo arquivo, `anexo_id`, `storage_path`, `url_arquivo` e `data_upload` anteriores são preservados.
- Quando uma NF é compartilhada com outras conciliações, cada conciliação recebe um registro de anexo que referencia o mesmo `storage_path`; o anexo original não é movido.
- Tributos de Nota Fiscal permanecem em `metadata.nota_fiscal.tributos` e não alimentam os tributos da operadora/TISS.
- OCR apenas sugere dados; os campos podem ser revisados antes de salvar.


## Complemento de revisão — 16/12/2026

Ao documentar o fluxo, usar NF e CNPJ fictícios; não publicar anexos reais. Conferir que edição sem novo arquivo preserva o vínculo e que a URL assinada respeita o tenant.
