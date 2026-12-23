import type { Permissao } from "@/lib/acesso/permissoes";

export type Capitulo = {
  id: string;
  titulo: string;
  resumo: string;
  /** Quem pode fazer isto. Sem permissão definida, vale para todos. */
  permissao?: Permissao;
  href?: string;
  passos: string[];
  duvidas?: [pergunta: string, resposta: string][];
};

export const CAPITULOS: Capitulo[] = [
  {
    id: "geral",
    titulo: "Para começar",
    resumo: "O caminhão passa por Portaria, Classificação, Pátio, Tombadores e volta à Portaria para sair.",
    passos: [
      "Entre com o usuário e a senha que o administrador criou. No primeiro acesso, o sistema pede para trocar a senha.",
      "O menu mostra só as telas do seu perfil. As telas abertas se atualizam sozinhas; não precisa recarregar.",
      "Em Cargas, busque pela placa, pelo número ou pelo motorista e abra a carga para ver tudo o que aconteceu com ela.",
      "Aconteceu algo fora do normal? Na tela da carga, use Registrar ocorrência.",
      "Ao terminar, use Sair, principalmente em computador compartilhado. A sessão dura até 12 horas.",
    ],
    duvidas: [
      ["Esqueci a senha.", "Peça uma nova ao administrador. Depois de 5 erros seguidos, espere 5 minutos para tentar de novo."],
      ["Apareceu “Sem conexão com o sistema”.", "O que está na tela pode estar desatualizado. Confira a rede; o aviso some sozinho quando a conexão voltar."],
      ["O tempo ficou vermelho.", "A etapa passou do limite definido em Cadastros, Limites de tempo. Ela também aparece em Alertas."],
    ],
  },
  {
    id: "portaria",
    titulo: "Portaria",
    resumo: "Registra a entrada e a saída dos caminhões.",
    permissao: "portaria.operar",
    href: "/portaria",
    passos: [
      "Na chegada, toque em Registrar entrada e informe a placa e o produto. Ticket, transportadora, motorista e peso bruto são opcionais.",
      "Se a placa já veio antes, a transportadora e o motorista são preenchidos com os últimos usados. Confira antes de salvar.",
      "Na saída, encontre o caminhão em Prontos para sair, toque em Registrar saída e informe a tara.",
    ],
    duvidas: [
      ["O sistema diz que o caminhão já está na unidade.", "A saída da viagem anterior não foi registrada. Registre a saída e depois a nova entrada."],
      ["Não sei a tara.", "Pode deixar em branco, mas a carga fica sem peso líquido e fora das somas dos silos e dos relatórios."],
    ],
  },
  {
    id: "classificacao",
    titulo: "Classificação",
    resumo: "Mede a amostra e decide se a carga segue.",
    permissao: "classificacao.operar",
    href: "/classificacao",
    passos: [
      "Em Aguardando classificação, toque em Iniciar quando começar a análise. O tempo conta a partir daí.",
      "Toque em Lançar resultado e preencha todos os itens. O que passar do limite fica marcado na hora.",
      "Escolha a decisão: liberar para o pátio, reter ou recusar. Reter, recusar ou liberar fora do padrão pede explicação.",
      "Uma carga retida fica na mesma tela até alguém liberar ou recusar.",
      "Para imprimir, abra a carga e use Registro de classificação.",
    ],
  },
  {
    id: "patio",
    titulo: "Pátio",
    resumo: "Organiza a fila e chama os caminhões para os tombadores.",
    permissao: "patio.operar",
    href: "/patio",
    passos: [
      "A fila segue a ordem de liberação. Toque em Convocar e escolha o tombador; a placa aparece na TV.",
      "Quando o caminhão sair do pátio, toque em Saiu do pátio.",
      "Para mudar a posição de um caminhão na fila, use Mover. Para mudar de equipamento, use Trocar tombador.",
      "Se o caminhão chamado não vai descarregar agora, use Devolver à fila.",
    ],
    duvidas: [
      ["Por que pede um motivo?", "Passar na frente de outro caminhão do mesmo produto e mudar a fila são exceções. O motivo fica no histórico de alterações."],
    ],
  },
  {
    id: "tombadores",
    titulo: "Tombadores",
    resumo: "Recebe o caminhão, faz o checklist e registra a descarga.",
    permissao: "tombador.operar",
    href: "/tombadores",
    passos: [
      "Escolha o seu tombador no topo da tela.",
      "Quando o caminhão encostar, toque em Registrar chegada.",
      "Toque no checklist e responda cada item. Um item obrigatório não conforme impede a descarga até ser refeito.",
      "Toque em Iniciar descarga no momento em que ela começar.",
      "No fim, toque em Finalizar descarga e informe o silo que recebeu de verdade. Se a carga foi dividida, informe a parte de cada silo.",
      "Para imprimir, abra a carga e use Registro de descarga.",
    ],
    duvidas: [
      ["O botão Iniciar descarga foi recusado.", "O tombador pode estar parado, em manutenção ou ainda descarregando outro caminhão. A mensagem diz qual é o caso."],
      ["Informei o silo errado.", "Peça ao gestor para usar Corrigir destino na tela da carga. O destino anterior fica no histórico."],
    ],
  },
  {
    id: "paradas",
    titulo: "Paradas",
    resumo: "Registra quando um equipamento ou setor para, e por quê.",
    permissao: "paradas.registrar",
    href: "/paradas",
    passos: [
      "No cartão do tombador, toque em Parar. Para silos e setores, use Registrar parada na tela Paradas.",
      "Escolha o motivo. Se a parada começou antes, ajuste o horário.",
      "Quando voltar a operar, toque em Encerrar parada e conte o que foi feito.",
      "Parada já encerrada que ninguém registrou? Registre com o horário de começo e de fim.",
    ],
    duvidas: [
      ["Parou no meio de uma descarga.", "Registre normalmente. O sistema liga a parada à carga e separa o tempo interrompido do tempo efetivo."],
    ],
  },
  {
    id: "acompanhar",
    titulo: "Indicadores e rastreabilidade",
    resumo: "Mostra o desempenho da unidade e o que cada silo recebeu.",
    permissao: "indicadores.ver",
    href: "/indicadores",
    passos: [
      "Em Indicadores, escolha o período. Os números contam as cargas que terminaram a descarga nele.",
      "Em Tempo de cada etapa, a barra é a média e o traço vertical é o limite. Barra vermelha é média acima do limite.",
      "Abra um tombador na tabela para ver a fila, os tempos e as paradas só dele.",
      "Em Rastreabilidade, escolha o silo para ver cada caminhão que descarregou nele.",
    ],
    duvidas: [
      ["O peso parece menor do que deveria.", "Cargas sem peso bruto ou sem tara ficam fora da soma. A tela diz quantas são."],
    ],
  },
  {
    id: "relatorios",
    titulo: "Relatórios",
    resumo: "Leva os dados para PDF ou Excel.",
    permissao: "relatorios.ver",
    href: "/relatorios",
    passos: [
      "Escolha o relatório, o período e os filtros. A prévia mostra as primeiras linhas.",
      "Abrir PDF mostra o arquivo pronto para imprimir. Baixar Excel traz todas as colunas, com números e datas que podem ser somados e filtrados.",
      "Para o histórico completo de um caminhão, use Movimentações com a placa dele.",
    ],
  },
  {
    id: "excecoes",
    titulo: "Correções e cancelamentos",
    resumo: "O que só o gestor e o administrador fazem.",
    permissao: "excecoes.autorizar",
    passos: [
      "Na tela da carga, Corrigir destino muda o silo registrado e Cancelar carga encerra uma entrada feita por engano.",
      "Em Paradas, Corrigir ajusta motivo e horários de uma parada.",
      "Toda correção pede motivo e aparece em Histórico de alterações, com o valor anterior e o novo.",
    ],
  },
  {
    id: "cadastros",
    titulo: "Cadastros",
    resumo: "Produtos, itens de classificação, tombadores, silos, motivos de parada, checklist, turnos e limites.",
    permissao: "cadastros.editar",
    href: "/cadastros",
    passos: [
      "Antes de começar a usar, confira todos os cadastros: os que vêm prontos são só exemplos.",
      "Cadastro que não é mais usado deve ser inativado. Ele some das escolhas, mas continua no histórico.",
      "Coloque um tombador ou silo em manutenção pela situação do cadastro. Para uma interrupção curta, use Paradas.",
      "Mudar um limite de classificação vale para as próximas análises; as anteriores guardam o limite do dia.",
    ],
  },
  {
    id: "usuarios",
    titulo: "Usuários",
    resumo: "Cria acessos e define o que cada pessoa faz.",
    permissao: "usuarios.gerenciar",
    href: "/usuarios",
    passos: [
      "Crie um usuário para cada pessoa, com a senha provisória e os perfis. Não compartilhe acessos: o histórico mostra quem fez cada registro.",
      "Quando alguém sair da equipe, desmarque o usuário como ativo. O acesso é encerrado na hora.",
      "Para a TV, crie um usuário só com o perfil Painel de TV e consulta, entre com ele no aparelho e abra Painel de TV em tela cheia.",
    ],
  },
  {
    id: "copias",
    titulo: "Cópias de segurança",
    resumo: "Protege os dados e recupera o sistema.",
    permissao: "copias.gerenciar",
    href: "/copias",
    passos: [
      "O sistema copia os dados sozinho a cada 6 horas com movimento. Antes de uma mudança grande, use Fazer cópia agora.",
      "Baixe uma cópia por semana e guarde fora deste computador, em local protegido: ela tem dados de pessoas.",
      "Para voltar no tempo, use Restaurar. Tudo o que foi registrado depois daquela cópia sai das telas.",
    ],
    duvidas: [
      [
        "O sistema não abre e diz que o arquivo de dados está danificado.",
        "Isto só acontece sem o banco de dados. No computador que roda o sistema: pare o sistema, abra a pasta dos dados, renomeie sistema.json, copie para lá a cópia mais nova da pasta copias com o nome sistema.json e ligue o sistema de novo.",
      ],
    ],
  },
];
