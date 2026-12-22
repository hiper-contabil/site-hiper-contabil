# Site Hiper Contábil

Site + painel + portal de admissão, para **Cloudflare Workers** com banco **D1**.

| Pasta | O que é |
|---|---|
| `public/` | Única pasta publicada: páginas, estilos, scripts, imagens e modelos |
| `worker/` | API, blog, sincronização do Instagram |
| `migrations/` | Estrutura do banco e conteúdo inicial (1 publicação e 88 vídeos) |
| `scripts/` | Servidor local e testes |
| `_backup/` | Site original, antes das mudanças. Não é publicado |
| `.local/` | Banco e segredos só deste computador. Não publicar nem enviar |
| `estatico/` | Gerada por `npm run estatico`: o site sem login, pronto para publicar |

## Usar neste computador

Precisa do Node 24 ou mais novo. Não há nada para instalar.

```bash
npm run dev
```

Abra http://localhost:8788. O painel fica em `/admin`; no primeiro acesso, use o `CODIGO_INSTALACAO` de `.local/segredos.json`.

```bash
npm test
```

## Endereços

- `/blog` e `/blog/nome-da-publicacao`: blog e comunicados
- `/videos`: vídeos
- `/formularios`: portal do empregador (ficha de admissão); `/formularios?previa=1` mostra o modelo
- `/admin`: painel da equipe (Master e usuários restritos por área)
- `/privacidade`: política de privacidade
- `/cnpj-tecnico`: passo a passo do CNPJ Técnico. Fica no menu "Ferramentas", mas não aparece no Google (também abre por `/CNPJtecnico` e variações, em `public/_redirects`). Os prints ficam em `public/assets/img/cnpj-tecnico/`
- `/emissao-guia-INSS`: passo a passo da guia do INSS, com simulador do salário base. Fica no menu "Ferramentas" e aparece no Google (também abre em minúsculas, por `public/_redirects`). Os prints ficam em `public/assets/img/guia-inss/`. **Todo ano**, com a tabela nova do INSS, atualize `ANO`, `MIN` e `TETO` em `public/assets/js/guia-inss.js` e os valores escritos na página
- `/calculadora-reforma-tributaria`: calculadora para clientes e para quem quer simular sem se identificar. Fica no menu "Ferramentas", mas não aparece no Google

## Publicar só o site, sem login (versão estática)

Publica o site com os vídeos e o blog já definidos, mas sem painel e sem ficha online. Nenhum banco de dados é usado no Cloudflare. A calculadora lê um arquivo JSON que vai junto (veja "Calculadora da Reforma Tributária"). Funciona no plano **gratuito** do Cloudflare. Os links de "Ficha de admissão" levam aos modelos para baixar.

Os vídeos e o blog vêm do banco **deste computador**. Para mudar algum, rode `npm run dev`, ajuste em http://localhost:8788/admin e gere a pasta de novo.

**Capas e vídeos novos do Instagram:** nesta versão nada se atualiza sozinho. Com o `IG_TOKEN` em `.local/segredos.json` (veja "Instagram" mais abaixo), rode `npm run dev`, clique em **Sincronizar agora** em `/admin > Vídeos do Instagram` até sumir o aviso "Faltam N capa(s)", e só então gere a pasta e publique. Repita sempre que quiser trazer vídeos novos.

1. Gerar a pasta `estatico/`:

```bash
npm run estatico
```

Para ver a pasta antes de publicar, em http://localhost:8789:

```bash
npm run estatico:ver
```

2. Publicar. Escolha **um** destes caminhos.

**Pelo navegador:** no painel do Cloudflare, vá em Workers & Pages > Create > Pages > Upload assets (enviar arquivos). Dê um nome ao projeto e envie **só** a pasta `estatico/` ou o arquivo `site-hiper-estatico.zip`, criado com `npm run estatico:zip`. Não envie a pasta do projeto inteira.

**Pelo terminal:**

```bash
npx wrangler login
```

```bash
npx wrangler pages deploy estatico --project-name hipercontabil --branch main
```

Ou gere e publique de uma vez:

```bash
npm run publicar
```

O site está em um projeto **Pages**: não use `wrangler deploy` (sem `pages`), que cria outro projeto, do tipo Worker, com o mesmo nome.

Para ligar o domínio, siga a seção "Domínio" mais abaixo. No Pages, o domínio entra em Custom domains, dentro do projeto.

## Calculadora da Reforma Tributária

Os dados ficam em um arquivo JSON, sem banco de dados. O original fica em `.local/reforma-clientes.json`, e `npm run estatico` o copia para `estatico/dados-calculadora-<código>/reforma-clientes.json`. O código do nome da pasta é aleatório e muda a cada geração: é ele que impede alguém de baixar a lista inteira. Além disso, a função recusa qualquer pedido feito direto a essa pasta.

O navegador calcula um identificador a partir do CNPJ e do código do cliente e envia só ele. A função `/api/calculadora` (`_worker.js`) lê o JSON e devolve só o registro daquela empresa, ainda cifrado.

**Limites de consultas erradas** (em `worker/calculadora.js`): 10 a cada 15 minutos e 30 por dia por endereço de internet, e 500 por dia no total. Essa contagem fica na memória de cada servidor do Cloudflare, então é aproximada.

**Versão 3 do JSON (opcional):** o sistema já aceita um JSON em que o servidor reconhece o CNPJ sem saber qual é e, depois de 8 erros, bloqueia aquele CNPJ até o dia seguinte. Só vale quando o programa que cria o JSON passar a gerar `"versao": 3`. Para que essa contagem seja a mesma em todos os servidores do Cloudflare, crie um KV e ligue-o ao projeto com o nome `CALCULADORA_LIMITES`; sem ele, a contagem é aproximada.

**Conta de 2027:** o ISS fica por dentro do preço do serviço, fora da base da CBS e do IBS, e elas ficam fora da base do ISS. As fórmulas estão em `c2027Total` e `c2027Liq`, em `public/assets/js/calculadora-reforma.js`.

**Nunca** coloque o JSON em `public/` ou no GitHub, nem divulgue o nome da pasta `dados-calculadora-...`.

### O que dá para mudar à mão no JSON

- `cbs` e `ibs`: as alíquotas. Números com ponto e sem aspas, como `10.4` e `0.1`. Não apague a linha do `ibs`: sem ela, a calculadora entende que `cbs` traz a soma das duas.
- `grupos`: o nome e a `reducao` de cada ramo, de 0 a 100, sem aspas. Vale só para o cliente identificado: as reduções da simulação sem identificação ficam em `ATIVIDADES`, em `public/assets/js/calculadora-reforma.js`, e nos textos da página.
- `gerado_em`: a data, para conferir depois se a versão nova está no ar.
- `itens`, `sal` e `iteracoes`: **não mexer**. As empresas são cifradas. Para incluir, tirar ou corrigir uma empresa é preciso gerar o JSON de novo no programa que o cria e trocar o arquivo inteiro.

### Trocar os dados sem terminal (só com o navegador)

1. Na pasta do site (`estatico/`, ou o zip extraído), abrir a pasta `dados-calculadora-...` e editar ou substituir `reforma-clientes.json`, **sem mudar o nome da pasta nem do arquivo**.
2. No Cloudflare: Workers & Pages > `hipercontabil` > Create a new deployment > Production, arrastar a pasta do site **inteira** e publicar.
3. Abrir https://www.hipercontabil.com.br/api/calculadora. Aparece a data de `gerado_em` ou uma mensagem dizendo o que está errado no arquivo.

Cada publicação substitui o site inteiro. Por isso, quem publica precisa partir da versão mais nova: o JSON editado deve voltar para `.local/reforma-clientes.json`, e a pasta do site deve ser entregue de novo depois de cada mudança no código.

Na versão completa, com login, a calculadora só funciona no computador (`npm run dev`): ainda falta definir como o JSON iria para lá.

## Publicar no Cloudflare (versão completa, com login)

**Plano:** use o Workers Paid (mínimo de US$ 5 por mês). No Free, cada requisição tem 10 ms de processamento, e conferir uma senha com segurança costuma passar disso. O Paid também guarda 30 dias de histórico do banco (Free: 7).

1. Entrar na conta:

```bash
npx wrangler login
```

2. Criar o banco e copiar o `database_id` para `wrangler.jsonc`:

```bash
npx wrangler d1 create hipercontabil
```

3. Criar as tabelas e o conteúdo inicial:

```bash
npx wrangler d1 migrations apply hipercontabil --remote
```

4. Publicar:

```bash
npx wrangler deploy
```

5. Gerar e guardar os segredos. `SEGREDO`: 32 ou mais caracteres aleatórios. `CODIGO_INSTALACAO`: 12 ou mais, usado uma vez.

```bash
npx wrangler secret put SEGREDO
```

```bash
npx wrangler secret put CODIGO_INSTALACAO
```

> Guarde o `SEGREDO` em local seguro. Se ele mudar, **todas as senhas deixam de funcionar**.

6. Abrir `/admin` no endereço `*.workers.dev` e criar o Master **imediatamente**.
7. Testar antes de ligar o domínio. Em `*.workers.dev` os formulários já enviam e-mails de verdade.

### Instagram

**Como gerar o token** (a conta @hiper.contabil precisa ser profissional: Comercial ou Criador de conteúdo):

1. Em https://developers.facebook.com, abra o app da Hiper (ou crie um do tipo **Empresa**) e adicione o caso de uso **"Gerenciar mensagens e conteúdo no Instagram"**.
2. Em **API do Instagram > Configuração da API com login do Instagram**, no passo **"Gerar tokens de acesso"**, clique em **Adicionar conta**, entre com a conta do Instagram da Hiper e autorize.
3. Clique em **Gerar token** ao lado da conta e copie o valor. Ele começa com `IGAA` e tem perto de 200 caracteres.

Não confunda com a **"Chave secreta do app"** (32 letras e números, em Configurações do app > Básico): ela não serve aqui e não deve ser compartilhada.

Na versão completa, guarde o token no Cloudflare:

```bash
npx wrangler secret put IG_TOKEN
```

A sincronização roda a cada 30 minutos e renova o token sozinha. Para usar o modo Facebook, mude `IG_MODO` para `facebook` em `wrangler.jsonc` e defina `IG_USER_ID`; nesse modo não há renovação automática. Até conectar, os vídeos aparecem sem capa (o vídeo continua tocando dentro do site).

**Capas:** os endereços de capa que o Instagram entrega expiram em poucos dias, então a sincronização baixa uma cópia de cada capa e o site a serve em `/api/capa/<código>`. São até 25 capas por sincronização; na primeira vez, clique em **Sincronizar agora** no painel algumas vezes (ou espere as próximas execuções) até o aviso "Faltam N capa(s)" sumir. Na versão estática (`npm run estatico`), as capas guardadas viram arquivos em `assets/img/capas/`.

**Testar no computador:** coloque `"IG_TOKEN": "..."` em `.local/segredos.json`, rode `npm run dev` e use **Sincronizar agora** em `/admin`.

#### Capas na versão estática

O Instagram só entrega as capas a quem tem um token da conta. Sem token, os vídeos aparecem sem capa.

1. **Conta profissional:** no app do Instagram de @hiper.contabil, vá em Configurações > Tipo de conta e ferramentas e mude para conta profissional (Empresa ou Criador de conteúdo).
2. **App na Meta:** em developers.facebook.com, entre com uma conta do Facebook e use Meus apps > Criar app. Escolha o caso de uso do Instagram ("Gerenciar mensagens e conteúdo no Instagram"). Os nomes dos menus podem variar.
3. **Gerar o token:** no app, abra Instagram > Configuração da API com login do Instagram > Gerar tokens de acesso. Adicione a conta @hiper.contabil e copie o token.
   - Se a Meta pedir: adicione a conta em Funções do app > Testadores do Instagram e aceite o convite no Instagram, em Configurações > Apps e sites.
4. **Guardar o token:** abra `.local/segredos.json` e acrescente a linha `"IG_TOKEN": "o-token-copiado"`, com vírgula na linha anterior. Esse arquivo não vai para o GitHub.
5. **Baixar e publicar:** rode estes comandos e envie a pasta `estatico/` (ou o zip dela) ao Cloudflare.

```bash
npm run capas
```

```bash
npm run estatico
```

O token vale 60 dias e é renovado sozinho sempre que `npm run capas` roda. Se passar desse prazo sem rodar, gere outro no passo 3. Rode `npm run capas` também quando houver vídeos novos no Instagram.

### Domínio

1. Adicionar `hipercontabil.com.br` ao Cloudflare e copiar **todos** os registros do Wix: os 7 MX do Google, SPF, TXT do Google e do Brevo, DKIM e DMARC. Sem isso o e-mail para.
2. Desativar o DNSSEC no Registro.br, se houver, e trocar os nameservers.
3. No Worker: Settings > Domains & Routes > Add > Custom Domain > `www.hipercontabil.com.br`. Se já existir um CNAME para `www`, apague-o antes.
4. Criar uma regra de redirecionamento de `hipercontabil.com.br` para `https://www.hipercontabil.com.br`, com um registro DNS com proxy para o domínio sem `www` (A `192.0.2.0`).
5. Conferir e-mail, formulários e painel antes de cancelar o Wix.
6. Na primeira mensagem, o FormSubmit envia um e-mail de ativação para contato@hipercontabil.com.br.

## Rotina

- **Empresas:** todo cadastro entra como "Aguardando liberação". Confirme por telefone que a pessoa representa a empresa antes de liberar.
- **Senha esquecida (empresa):** Painel > Empresas > Gerar código de senha (24 horas).
- **Senha esquecida (equipe):** um Master define outra em Usuários. O Master principal não tem recuperação: crie um segundo Master.
- **Fichas novas não geram e-mail:** confira a Visão geral do painel.
- **Cópia do banco:** faça periodicamente e guarde em local protegido, pois contém dados pessoais.

```bash
npx wrangler d1 export hipercontabil --remote --output copia.sql
```

## Conferir antes de publicar

- Política de privacidade: é um texto-base; precisa de revisão jurídica, inclusive prazos de guarda.
- Cálculo do simulador de IR: usa a tabela de maio/2025 para todos os meses, como nas duas versões originais.
- Número de clientes: o site diz +300; a versão do Tarcísio, +350.
- WhatsApp: o site usa (27) 3223-5977; o modelo `ficha-admissao-funcionario.docx` traz outro número no rodapé.
- CNPJ e CRC não constam no rodapé.
- As fichas e contas da versão do Tarcísio não foram migradas.
