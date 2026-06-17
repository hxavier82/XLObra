# XLSTRUCT Obra

PWA para registo rápido de informação em obra (faturas, diário de obra, materiais, incidências e clientes), com fotografia, pesquisa, dashboard e exportação. Funciona 100% offline, sem servidor, sem Firebase e sem serviços pagos.

## Estrutura dos ficheiros

```
xlstruct-obra/
├── index.html
├── styles.css
├── app.js
├── db.js
├── manifest.json
├── service-worker.js
└── icons/
    ├── icon-192.png
    └── icon-512.png
```

Não alterar os nomes dos ficheiros nem a estrutura de pastas — os caminhos estão referenciados exatamente assim no `manifest.json` e no `service-worker.js`.

## Como funciona

- **Obras**: criar, editar, arquivar e listar.
- **Novo Registo**: botão grande na página inicial → escolher obra, categoria, tirar fotografia (comprimida automaticamente) e escrever nota. Data/hora são automáticas.
- **Pesquisa**: filtrar por obra, categoria e palavra-chave na nota.
- **Dashboard**: contagens por obra, total de faturas, total de incidências e últimos registos.
- **Exportar**: CSV, ficheiro Excel (.xls, abre diretamente no Excel/Google Sheets) e backup JSON completo (que também pode ser reimportado).
- Todos os dados ficam guardados no telemóvel, em IndexedDB. Nada é enviado para a internet.

## Publicar gratuitamente no Netlify

### Opção A — Arrastar e largar (mais simples, sem conta de programador)

1. Aceda a [app.netlify.com/drop](https://app.netlify.com/drop) (pode criar uma conta gratuita com o Google ou email).
2. Arraste a **pasta completa** `xlstruct-obra` (com todos os ficheiros acima) para a área indicada no browser.
3. O Netlify publica automaticamente e dá-lhe um endereço do tipo `https://nome-aleatorio.netlify.app`.
4. (Opcional) Em **Site settings → Change site name**, pode escolher um nome mais simples, por exemplo `xlstruct-obra.netlify.app`.

Pronto — o site já está online, com HTTPS automático (necessário para o Service Worker e instalação no Android funcionarem).

### Opção B — Através do GitHub (recomendada se for atualizar a app no futuro)

1. Crie um repositório novo no GitHub e envie estes ficheiros para lá.
2. Em [app.netlify.com](https://app.netlify.com), clique em **Add new site → Import an existing project**.
3. Ligue a sua conta GitHub e escolha o repositório.
4. Não é necessário comando de build nem pasta de publicação especial — deixe **Build command** vazio e **Publish directory** como `/` (a raiz do repositório).
5. Clique em **Deploy site**.

A partir daqui, sempre que enviar alterações para o GitHub, o Netlify publica automaticamente a nova versão.

## Instalar no Android (como aplicação)

1. Abra o endereço `https://....netlify.app` no **Google Chrome** no telemóvel.
2. Vá ao menu (⋮) no canto superior direito.
3. Toque em **"Instalar aplicação"** ou **"Adicionar ao ecrã principal"**.
4. A app aparece no ecrã principal com o ícone XLSTRUCT Obra, abrindo em ecrã inteiro (sem barra de endereço), tal como uma app nativa.

Depois da primeira abertura (que carrega e guarda o "app shell" em cache), a app continua a funcionar mesmo sem internet ou sem rede em obra.

## Notas importantes

- Cada vez que alterar algum ficheiro e publicar de novo, se quiser forçar todos os telemóveis a obter imediatamente a versão mais recente, suba o número em `CACHE_NAME` no início do `service-worker.js` (por exemplo, de `xlstruct-obra-v1` para `xlstruct-obra-v2`). Isto garante que o cache antigo é substituído.
- Os dados (obras, registos e fotografias) ficam guardados localmente no IndexedDB do navegador/telemóvel onde a app foi instalada. Se desinstalar a app ou limpar os dados do Chrome, os registos são perdidos — por isso vale a pena usar regularmente o botão **Exportar → Backup Completo (JSON)** para guardar uma cópia de segurança (por exemplo, enviando o ficheiro para uma pasta na cloud ou por email).
- Para repor a partir de um backup, use **Exportar → Importar Backup JSON**. Atenção: isto substitui todos os dados atuais pelos do ficheiro importado.
