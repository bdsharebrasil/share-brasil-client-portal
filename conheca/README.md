# Conheça a Share Brasil

Apresentação comercial interativa, em português, preparada para `https://conheca.share-brasil.com/`. Projeto estático independente, sem autenticação, variáveis de ambiente, APIs ou dados reais de clientes. O portal autenticado do repositório é a referência visual; esta pasta não altera seu funcionamento.

## Publicar no Cloudflare Pages

Ao conectar este repositório a **um projeto Pages separado**, configure:

| Configuração | Valor |
| --- | --- |
| Diretório raiz | `conheca` |
| Comando de compilação | `npm run build` |
| Diretório de saída | `dist` |
| Versão do Node | 20 ou superior |
| Variáveis de ambiente / segredos | Nenhum |

Não é necessário instalar dependências. O build usa apenas módulos nativos do Node. Se o provedor tentar detectar o projeto da raiz do repositório, ajuste o diretório raiz para `conheca` para que ele não compile o portal autenticado.

Depois da primeira publicação, em **Domínios personalizados**, adicione `conheca.share-brasil.com` e conclua a configuração DNS indicada pelo Cloudflare. A página já contém o domínio pretendido nos metadados e no compartilhamento social. Nenhum deploy ou alteração de DNS foi executado na criação deste código.

Para upload direto, publique o **conteúdo de `dist/`**. O arquivo `index.html` deve ficar na raiz publicada. Todo o conteúdo usa caminhos relativos e funciona sem regras de reescrita de SPA.

## Executar e verificar

```bash
cd conheca
npm run dev
```

Abra `http://localhost:3000`. Use um servidor HTTP; abrir `index.html` via `file://` impede o carregamento dos módulos em alguns navegadores.

```bash
npm test
npm run build
```

A pasta `dist` é gerada novamente pelo build e não deve ser editada diretamente. `serve.mjs` é apenas para desenvolvimento; o deploy não precisa de servidor Node.

## Conteúdo

- História da empresa desde 2017, em Cuiabá; gestão compartilhada e privada.
- Explicação da participação como cotista e das regras de agenda/rateio.
- Cinco frentes de gestão com navegação por clique e teclado.
- Portal de demonstração como **Pilot da Share**, sem cadastro.
- Agenda para os próximos seis meses com indisponibilidade fictícia e validação de conflitos. Uma reserva ocupa o dia inteiro nesta demo. Não representa a regra operacional definitiva.
- Solicitação, confirmação simulada com tripulação fictícia, cancelamento com confirmação e persistência local.
- Simulador reativo de rota, horas anuais por cotista, cotas iguais, dias e passageiros. Cálculo de curto/médio/longo prazo e comparação didática com propriedade integral e táxi aéreo.
- Histórico financeiro de junho a novembro de 2026. Filtros por mês, cotista e categoria; gráficos, balanço de antecipações, rateio em centavos e CSV com os filtros atuais.
- Relatório de despesas de viagem que detalha, sem duplicar, a linha correspondente do fechamento; comprovantes demonstrativos por item.
- Painel de manutenção, documentos ilustrativos e exemplo de diário de bordo.
- FAQ, escolha de interesse, links para telefone e WhatsApp com mensagem preenchida. A pessoa revisa e envia a mensagem no WhatsApp; a página não envia mensagens.
- Layout responsivo, foco visível, navegação por teclado, respeito a movimento reduzido e versão de impressão que reúne as cinco frentes e as telas da demonstração. O botão PDF abre a impressão do navegador; a pessoa pode escolher “Salvar como PDF”.

## Dados e cálculos

Tudo na demonstração é fictício. Os nomes, identificador `DEMO-01`, documentos, despesas e tripulação não correspondem à operação de um cliente. A foto e as marcas foram reutilizadas dos arquivos de identidade do próprio repositório; a aeronave da imagem é ilustrativa e não identifica o modelo usado nos cálculos.

`model.js` centraliza aeroportos, premissas, rateio e validações. `app.js` renderiza as telas e interações. `styles.css` contém os estilos e a impressão. `index.html` reúne os textos comerciais e os contatos.

**Simulador:** distância aproximada em linha reta, velocidade fictícia de 400 km/h e acréscimo de 9 minutos por trecho. Combustível de 240 L/h a R$ 8,50/L. Dois tripulantes; R$ 180/pessoa/dia; hotel R$ 400/pessoa/noite; hangar externo R$ 500/noite; taxa R$ 350/trecho. Noites = dias − 1. Estrutura anual fictícia: R$ 720 mil, dividida pelas cotas e pelas horas anuais de cada cotista. Reserva futura: R$ 900/h. Propriedade integral mantém o mesmo uso anual e assume todos os fixos. Táxi aéreo usa R$ 11.500/h mais as mesmas despesas de estadia e taxas, sem pretensão de representar uma cotação de mercado. Camadas e total são conciliados em centavos.

Não inclui aquisição da cota/aeronave, financiamento, depreciação, tributos específicos, reposicionamento ou eventos extraordinários. Não é plano de voo nem proposta, oferta de assentos, recomendação financeira ou promessa de economia. A aplicação explica essas limitações nas premissas, sem bloquear a experiência.

**Financeiro:** fixos em três partes iguais, com distribuição determinística dos centavos restantes; variáveis por horas de uso (40%, 35%, 25%). Total rateado = despesas = pagamentos; soma dos saldos de acerto = zero. O histórico é independente das simulações e das reservas criadas pelo visitante. Filtro de categoria afeta somente a tabela/CSV; competência e cotista afetam indicadores e gráficos.

**Armazenamento:** apenas reservas fictícias em `localStorage`, na chave `share-conheca-demo-v1`. Sem cookies de rastreamento, formulários de captação, analytics ou chamadas de rede. O botão de reiniciar restaura a experiência. Se o navegador bloquear o armazenamento, a demo funciona em memória e informa o visitante.

## Revisar antes da publicação comercial

Os textos seguem as informações fornecidas no roteiro. O dado “8 em 10” e a quantidade de aeronaves foram omitidos, pois estavam pendentes de confirmação. Também não se afirma que a empresa é certificada em RBAC 121/135.

Os contatos usados são os informados: (65) 98173-0641 no WhatsApp e (65) 98146-7766 para ligação. O roteiro não forneceu e-mail; nenhum endereço foi inventado. Não há vídeo incorporado, pois o vídeo ainda está em produção.

## Validação executada

Testes automatizados do modelo: composição dos custos, resposta às entradas, distâncias, rejeição de valores inválidos, conservação dos centavos, conciliação dos seis meses, conflitos e datas da agenda e recuperação de persistência inválida/bloqueada.

Revisão no navegador: página inicial, simulador com alteração de rota/cotas/dias, solicitação e confirmação simulada, persistência após recarga, filtros financeiros, comprovantes e versão em largura de celular. Não substitui homologação comercial das premissas e do texto.
