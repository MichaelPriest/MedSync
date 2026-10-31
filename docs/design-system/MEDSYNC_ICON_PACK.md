# Pacote visual MedSync — homologação

## Escopo entregue
A galeria autenticada `/design-system/icones` contém 62 ícones de uso visual (48 do pacote inicial mais 14 atalhos específicos da página Conciliações),
organizados em Navegação Principal, Conciliação e Financeiro, TISS e Integrações
e Ações e Utilidades. A navegação desktop/clínica/administrador SaaS,
os atalhos mobile e o alternador de produto usam o mesmo componente `MedSyncIcon`.

O componente foi inspirado nos quadros ilustrados do pacote MedSync (azul,
ciano e turquesa), mas usa **glyphs vetoriais Lucide com acabamento glossy CSS**
para manter legibilidade em tamanhos de 20–72 px, sem carregar imagens pesadas.
Não foi feita importação direta das ilustrações PNG originais na aplicação.

## Paleta e estados
- Gradiente padrão: `#0756d8` → `#0d93ed` → `#17d3bb`
- Alternativas: `teal`, `indigo`, `green`
- Alertas: `alert` (âmbar), `danger` (vermelho), para contextos semânticos
- Controle de movimento respeita `prefers-reduced-motion`.
- Temas claro/escuro: componentes com contraste interno branco.

## Uso
```jsx
import MedSyncIcon from '../components/ui/MedSyncIcon'

<MedSyncIcon name="conciliacoes" size="md" active={selecionado} />
<MedSyncIcon name="xml_importar" size="sm" variant="teal" />
<MedSyncIcon name="indeferir" size="sm" variant="danger" />
```

O nome semântico é preferido; `label`, `href` e `icon` permitem fallback
sem perder as funcionalidades anteriores. O pacote está no ramo
`feature/recurso-replica-treplica-mvp`; não foi mesclado à main.
Nenhuma tabela, dado financeiro, regra de acesso ou permissão foi alterada.
