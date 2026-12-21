# Recebimento de grãos

Sistema de gestão operacional e rastreabilidade de grãos: acompanha o caminhão da entrada até a saída da unidade.

## Como rodar

Precisa do Node.js 24 ou mais novo.

```
npm install
npm run dev
```

Abra http://localhost:3200. No primeiro acesso, o sistema pede para criar o usuário administrador.

## Caminho da carga

1. **Portaria** registra a entrada: placa, produto e, se houver, ticket, transportadora, motorista e peso bruto.
2. **Classificação** mede a amostra e libera, retém ou recusa.
3. **Pátio** organiza a fila e convoca para um tombador.
4. **Tombadores** registra a chegada, o checklist, o início e o fim da descarga, com o silo que recebeu.
5. **Portaria** registra a saída, com a tara.

As telas abertas se atualizam sozinhas a cada 4 segundos. Furar a fila do mesmo produto, trocar de tombador, corrigir o
destino e cancelar uma carga pedem justificativa e ficam no histórico.

## Controle

- **Paradas** registra interrupções de tombador, silo, setor ou da unidade toda, com motivo e duração. Um tombador parado
  não inicia descarga. A parada que acontece durante uma descarga aparece na carga e é descontada do tempo efetivo.
- **Alertas** reúne caminhões e paradas acima do limite. Os limites ficam em Cadastros.
- **Rastreabilidade** mostra o que cada silo recebeu, por período, produto, placa e tombador.
- **Painel de TV** (`/painel`) mostra os chamados, os tombadores e a fila, sem nomes de motoristas. Para a TV, crie um
  usuário só com o perfil "Painel de TV e consulta": ele não altera nada e fica conectado por 90 dias.

## Gestão

- **Indicadores** mostra toneladas, descargas e o tempo médio de cada etapa contra o limite, por dia, turno e tombador.
  Conta as cargas que terminaram a descarga no período.
- **Relatórios** gera cargas, classificação, recebimento por silo, paradas, desempenho e movimentações em PDF ou Excel.
  O PDF vai até 3.000 linhas; acima disso, use o Excel ou um período menor. Nomes de motoristas não entram.
- **Impressões**: na tela da carga, registro de classificação e registro de descarga, com espaço para assinatura.
- **Manual** (`/manual`) explica cada tela para quem usa, começando pelo que é do perfil da pessoa.

## Cópias de segurança

O sistema copia os dados sozinho a cada 6 horas com movimento e guarda as 60 últimas. O administrador também pode fazer,
baixar e restaurar cópias em **Cópias de segurança**. Por padrão elas ficam em `dados/copias`, no mesmo disco: para
proteger contra defeito no disco, aponte `COPIAS_DIR` para outro disco ou pasta de rede. As cópias têm dados de pessoas
e o código das senhas; guarde em local com acesso restrito.

Se o arquivo de dados for danificado e o sistema não abrir: pare o sistema, renomeie `dados/sistema.json`, copie a cópia
mais nova para o lugar dele com o nome `sistema.json` e ligue de novo.

## Onde ficam os dados

Tudo é gravado em `dados/sistema.json`, criado sozinho na primeira vez com cadastros de exemplo. Para recomeçar do zero,
pare o sistema e renomeie a pasta.

O arquivo é regravado inteiro a cada registro, então fica mais lento conforme cresce. Medido em um computador comum: cerca
de 0,2 segundo por gravação com 4 mil cargas e 1 segundo com 12 mil. Passe para o banco de dados antes de chegar a 10 mil
cargas.

O restante do sistema só conhece a interface `Armazenamento` (`src/lib/dados/tipos.ts`). Para passar a usar um banco de
dados, crie outra implementação dela e troque em `src/lib/dados/index.ts`. O arquivo local serve para **um** processo do
sistema por vez.

As opções de configuração estão em `.env.example`.

## Comandos

| Comando             | Para que serve                                              |
| ------------------- | ----------------------------------------------------------- |
| `npm run dev`       | Desenvolvimento, na porta 3200                              |
| `npm run build`     | Gera a versão de produção                                   |
| `npm start`         | Roda a versão de produção, na porta 3200                    |
| `npm test`          | Testes das regras                                           |
| `npm run tipos`     | Confere os tipos                                            |
| `npm run lint`      | Confere o estilo do código                                  |
| `npm run dev:teste` | Porta 3201 com os dados de `.env.teste`, separados dos seus |

## Organização

- `src/app/(acesso)`: login, primeiro acesso e troca de senha
- `src/app/(sistema)`: telas internas
- `src/lib/cargas/servico.ts`: regras de cada etapa; toda mudança de situação passa por `avancar`
- `src/lib/cargas/etapas.ts`: situações da carga, tempos medidos e limites
- `src/componentes/ao-vivo.tsx`: atualização automática das telas
- `src/lib/cargas/rastreabilidade.ts`: recebimentos por silo
- `src/lib/paradas`: regras e indicadores das paradas
- `src/lib/alertas.ts`: o que vira alerta
- `src/lib/indicadores.ts`: médias e totais por dia, turno e tombador
- `src/lib/relatorios`: `montar.ts` escolhe os dados; `pdf.ts` e `excel.ts` escrevem o arquivo
- `src/lib/pdf`: aparência dos PDFs e os registros impressos da carga
- `src/lib/copias.ts` e `src/lib/dados/arquivo.ts`: cópias de segurança
- `src/app/(sistema)/manual/conteudo.ts`: textos do manual
- `src/app/(painel)/painel`: painel de TV
- `src/lib/cadastros/definicoes.ts`: campos de cada cadastro; tabela, formulário e validação saem daqui
- `src/lib/acesso/permissoes.ts`: o que cada perfil pode fazer
- `src/lib/auditoria.ts`: registro de alterações
- `testes`: testes das regras
