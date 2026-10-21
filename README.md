# Share Brasil Client Portal

Share Brasil - Compartilhamento de aeronaves é uma empresa de compartilhamento de aeronaves, que administra cotas, agenda os voos e apresenta o relatorio de custos aos seus clientes.
Em anexo temos o arquivo do backend worker cloudflare que também será usado para construirmos o 'Portal Cliente'.
Nele também já existe algumas rotas mas eu quero um front end moderno, experiencia premium e profissional, não quero nada com aparencia de IA , excesso de @connector:neon:"Neon" ou blur.
Eu quero que meu cliente primeiro veja uma pagina de login com a janela do avião fechada com os campos de login e senha, e ao digitar seu login que é autenticado pelo worker usando a tabela do d1 de forma simples tabela user_cliente, ele abre o dashboard inicial.
Nele ele tem a tela de boas vindas com sua razão social, uma prévia curta de assuntos financeiros como alguma despesa pendente que merece atenção, se tiver algum voo agendado para os proximos dias e um menu de acesso fácil ao financeiro, agendamento e manutenções.
O sidebar eu quero moderno, um pouco separado do dashboard com bordas levemente arredondadas estilo mac apple, e nele teremos 'Agendamento de voo', 'Financeiro', 'Sua Aeronave', 'Manutenção' e ' Configurações'. Icone da share brasil em cima escrito 'Portal Cliente'.
A pagina de agendamento eu quero uma pagina funcional para ele poder agendar o seu voo, ver seu histórico e em todos os tamanhos de tela, o agendamento precisa ser pratico e funcional. em uma segunda tab ele terá um diario de bordo resumido apenas com os seus voos. 
Financeiro: aqui eu quero uma pagina dedicada e merece muita atenção, dentro do financeiro teremos algumas tabs onde ele pode mudar a tela e ver outra informação, primeira tab será a tela inicial do financeiro, ele ve as movimentações recentes, despesas pendentes, pode anexar o comprovante de pagamento e solicitar a baixa, e ver um resumo de valores do mês até o momento, na segunda tab teremos ' Meu Balanço', nessa tab ele irá ver todos os lançamentos em seu nome da tabela rateio_despesas se for um cliente ou rateio_hold se for um holdings.
Irá ver o mês atual ou poderá selecionar mais de um mês e ver a somatória, do balanço financeiro, de quem pagou o que, as porcentagens e valores e no fim dessa tabela ele tem os valores de total de pagamento de cada cotista.
Na segunda tab do financeiro será de gráficos e médias, nela ele terá de forma interativa um ranking de custos, o ticket médio de gasto com despesa de viagem, ticket médio de gasto com combustivel, uma evolução de custos e comparação com outro mês, ele precisa ver toda a saúde financeira dele e entender onde ele gasta mais. Na terceira tab ele terá 'Abastecimentos' nela ele irá ver uma tabela de lançamentos de todos os abastecimentos com data, fornecedor, anexos de nota fiscal etc, status, do mês ou somando outros meses ele pode enviar um comprovante de pagamento também caso tenha um abastecimento pendente e ver de qual voo se trata aquele abastecimento, exemplo: referente ao voo do dia x origem x destino x essa informação está na tabela lancamentos_diario_bordo.
Antes de seguir para os próximos menus e etapas eu quero até essa parte concluida, depois iremos seguir para a próxima fase.
Use o backend em anexo, para o login eu quero simples apenas usando a tabela mesmo pois estamos em teste, e também em anexo tem o schema do d1, e as imagens de referencia para criar o design , no dashboard inicial eu quero a aeronave de cada cotista na tela na tabela aeronave tem url_imagem.
Precisa ser responsivo em todos os tamanhos de tela, tablet, notebook e no celular eu quero uma experiencia quase nativa mobile.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/45baa1ab-deb8-42db-9736-b08f45186635).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
