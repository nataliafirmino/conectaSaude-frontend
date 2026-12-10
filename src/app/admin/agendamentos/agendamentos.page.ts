import { Component, computed, signal } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { ConsultaService, ConsultaResponse} from '../../services/consulta.service';

export type StatusAgendamentoAdmin =
  | 'Pendente'
  | 'Confirmado'
  | 'Realizado'
  | 'Cancelado';

export type FiltroStatusAgenda = 'TODOS' | StatusAgendamentoAdmin;

type StatusBackendConsulta =
  | 'AGENDADA'
  | 'CONFIRMADA'
  | 'REALIZADA'
  | 'CANCELADA';

interface OpcaoStatus {
  valor: StatusBackendConsulta;
  texto: string;
}

export interface AgendamentoAdminMock {
  id: number;
  protocolo: string;
  iniciais: string;
  paciente: string;
  cidade: string;
  especialidade: string;
  tipo: 'Consulta' | 'Exame';
  hospital: string;
  profissional: string;
  dataIso: string;
  dataCurta: string;
  dataCompleta: string;
  hora: string;
  status: StatusAgendamentoAdmin;
}

@Component({
  selector: 'app-agendamentos',
  templateUrl: './agendamentos.page.html',
  styleUrls: ['./agendamentos.page.scss'],
  standalone: false,
})
export class AgendamentosPage {
  // Filtros
  readonly termoBusca = signal<string>('');
  readonly hospitalSelecionado = signal<string>('TODOS');
  readonly profissionalSelecionado = signal<string>('TODOS');
  readonly dataFiltro = signal<string>('');
  readonly filtroStatus = signal<FiltroStatusAgenda>('TODOS');

  // Lista de agendamentos
  readonly agendamentos = signal<AgendamentoAdminMock[]>([]);

  // Controle do modal
  readonly itemSelecionado = signal<AgendamentoAdminMock | null>(null);
  readonly modalDetalhesAberto = signal<boolean>(false);

  // Status escolhido no modal
  readonly statusSelecionado = signal<StatusBackendConsulta | ''>('');

  // Evita enviar várias alterações simultaneamente
  readonly salvandoAlteracao = signal<boolean>(false);

  constructor(
    private toastCtrl: ToastController,
    private consultaService: ConsultaService
  ) {}

  // Carrega os agendamentos sempre que a página é aberta
  ionViewWillEnter() {
    this.carregarAgendamentos();
  }

  // Busca os agendamentos no backend
  carregarAgendamentos() {
    this.consultaService.listarTodas().subscribe({
      next: (resposta) => {
        const listaConvertida = (resposta ?? []).map((consulta) =>
          this.converterConsulta(consulta)
        );

        this.agendamentos.set(listaConvertida);
      },
      error: (erro) => {
        console.error('Erro ao carregar agendamentos:', erro);
        this.mostrarToast('Não foi possível carregar os agendamentos.');
      },
    });
  }

  // Normaliza texto para busca no front (remove acentos e padroniza caixa)
  private normalizarTexto(valor: string | undefined | null): string {
    return (valor || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  // Converte os dados do backend para o formato utilizado no HTML
  private converterConsulta(
    consulta: ConsultaResponse
  ): AgendamentoAdminMock {
    const paciente =
      consulta.nomePaciente ||
      consulta.paciente?.nome ||
      'Paciente não informado';

    const cidade =
      consulta.cidadePaciente ||
      consulta.paciente?.cidadeOrigem ||
      consulta.paciente?.cidade ||
      'Cidade não informada';

    const nomeHospital =
      consulta.nomeHospital ||
      consulta.hospital?.nome ||
      'Hospital não informado';

    const nomeMedico =
      consulta.nomeMedico ||
      consulta.medico?.nome ||
      'Profissional não informado';

    const especialidade =
      consulta.especialidadeMedico ||
      consulta.medico?.especialidade ||
      consulta.especialidade ||
      'Não informada';

    const tipoOriginal = (
      consulta.tipo ||
      consulta.tipoAtendimento ||
      'Consulta'
    ).toUpperCase();

    const tipo: 'Consulta' | 'Exame' = tipoOriginal.includes('EXAME')
      ? 'Exame'
      : 'Consulta';

    const dataHora = consulta.dataHora || '';

    const dataIso =
      consulta.dataAgendamento ||
      (dataHora.includes('T') ? dataHora.split('T')[0] : '');

    const horaOriginal =
      consulta.horaAgendamento ||
      (dataHora.includes('T') ? dataHora.split('T')[1] : '');

    const hora = horaOriginal ? horaOriginal.substring(0, 5) : '--:--';

    const dataFormatada = this.formatarData(dataIso);

    return {
      id: consulta.id,
      protocolo:
        consulta.protocolo ||
        `CSPE-${String(consulta.id).padStart(3, '0')}`,
      iniciais: this.gerarIniciais(paciente),
      paciente,
      cidade,
      especialidade,
      tipo,
      hospital: nomeHospital,
      profissional: nomeMedico,
      dataIso,
      dataCurta: dataFormatada.curta,
      dataCompleta: dataFormatada.completa,
      hora,
      status: this.converterStatus(consulta.status),
    };
  }

  // Converte o status do backend para o texto do frontend
  private converterStatus(status: string): StatusAgendamentoAdmin {
    switch (status?.toUpperCase()) {
      case 'AGENDADA':
        return 'Pendente';

      case 'CONFIRMADA':
        return 'Confirmado';

      case 'REALIZADA':
        return 'Realizado';

      case 'CANCELADA':
        return 'Cancelado';

      default:
        return 'Pendente';
    }
  }

  // Converte o status do frontend para o backend
  private converterStatusBackend(
    status: StatusAgendamentoAdmin
  ): StatusBackendConsulta {
    switch (status) {
      case 'Pendente':
        return 'AGENDADA';

      case 'Confirmado':
        return 'CONFIRMADA';

      case 'Realizado':
        return 'REALIZADA';

      case 'Cancelado':
        return 'CANCELADA';
    }
  }

  // Gera as iniciais do paciente
  private gerarIniciais(nome: string): string {
    return nome
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((parte) => parte.charAt(0).toUpperCase())
      .join('');
  }

  // Formata a data recebida do backend
  private formatarData(data: string): {
    curta: string;
    completa: string;
  } {
    if (!data) {
      return {
        curta: 'Data não informada',
        completa: 'Data não informada',
      };
    }

    const [ano, mes, dia] = data.split('-').map(Number);
    const dataLocal = new Date(ano, mes - 1, dia);

    return {
      curta: dataLocal
        .toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: 'short',
        })
        .replace('.', ''),

      completa: dataLocal.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    };
  }

  // Obtém a data atual no formato YYYY-MM-DD
  private obterDataHoje(): string {
    const hoje = new Date();

    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
  }

  // Verifica se a data do atendimento já chegou
  private atendimentoPodeSerRealizado(item: AgendamentoAdminMock): boolean {
    if (!item.dataIso) {
      return false;
    }

    return item.dataIso <= this.obterDataHoje();
  }

  // Opções disponíveis para cada status
  opcoesStatus(item: AgendamentoAdminMock): OpcaoStatus[] {
    if (item.status === 'Pendente') {
      return [
        {
          valor: 'CONFIRMADA',
          texto: 'Confirmar agendamento',
        },
        {
          valor: 'CANCELADA',
          texto: 'Cancelar agendamento',
        },
      ];
    }

    if (item.status === 'Confirmado') {
      const opcoes: OpcaoStatus[] = [
        {
          valor: 'CANCELADA',
          texto: 'Cancelar agendamento',
        },
      ];

      if (this.atendimentoPodeSerRealizado(item)) {
        opcoes.unshift({
          valor: 'REALIZADA',
          texto: 'Marcar como realizado',
        });
      }

      return opcoes;
    }

    return [];
  }

  // Abre o modal com os dados selecionados
  verDetalhes(item: AgendamentoAdminMock) {
    this.itemSelecionado.set(item);
    this.statusSelecionado.set('');
    this.modalDetalhesAberto.set(true);
  }

  // Fecha o modal
  fecharDetalhes() {
    this.modalDetalhesAberto.set(false);
    this.itemSelecionado.set(null);
    this.statusSelecionado.set('');
  }

  // Aplica a alteração de status pela API
  aplicarAlteracao(item: AgendamentoAdminMock) {
    const novoStatus = this.statusSelecionado();

    if (!novoStatus || this.salvandoAlteracao()) {
      return;
    }

    // Verifica novamente se o atendimento pode ser realizado
    if (
      novoStatus === 'REALIZADA' &&
      !this.atendimentoPodeSerRealizado(item)
    ) {
      this.mostrarToast(
        'O atendimento só pode ser marcado como realizado a partir da data agendada.'
      );
      return;
    }

    this.salvandoAlteracao.set(true);

    this.consultaService.atualizarStatus(item.id, novoStatus).subscribe({
      next: (resposta) => {
        const statusAtualizado = this.converterStatus(resposta.status);

        // Atualiza a lista principal
        this.agendamentos.update((lista) =>
          lista.map((agendamento) =>
            agendamento.id === item.id
              ? {
                  ...agendamento,
                  status: statusAtualizado,
                }
              : agendamento
          )
        );

        // Atualiza os dados exibidos no modal
        this.itemSelecionado.set({
          ...item,
          status: statusAtualizado,
        });

        // Limpa a seleção de status
        this.statusSelecionado.set('');

        this.mostrarToast(
          `Status do atendimento atualizado para ${statusAtualizado.toLowerCase()}!`
        );

        this.salvandoAlteracao.set(false);
      },

      error: (erro) => {
        console.error('Erro ao atualizar status:', erro);

        this.mostrarToast(
          'Não foi possível atualizar o status do agendamento.'
        );

        this.salvandoAlteracao.set(false);
      },
    });
  }

  // Confirma um agendamento diretamente pelo card
  async confirmarAgendamento(item: AgendamentoAdminMock) {
    if (item.status !== 'Pendente') {
      return;
    }

    this.consultaService.atualizarStatus(item.id, 'CONFIRMADA').subscribe({
      next: (resposta) => {
        this.agendamentos.update((lista) =>
          lista.map((agendamento) =>
            agendamento.id === item.id
              ? {
                  ...agendamento,
                  status: this.converterStatus(resposta.status),
                }
              : agendamento
          )
        );

        this.mostrarToast(
          `Atendimento de ${item.paciente} confirmado com sucesso!`
        );
      },

      error: (erro) => {
        console.error('Erro ao confirmar agendamento:', erro);
        this.mostrarToast('Não foi possível confirmar o agendamento.');
      },
    });
  }

  // Opções de hospitais
  readonly hospitaisOpcoes = computed(() => {
    const nomes = Array.from(
      new Set(this.agendamentos().map((a) => a.hospital))
    );

    return nomes.sort((a, b) => a.localeCompare(b));
  });

  // Opções de profissionais
  readonly profissionaisOpcoes = computed(() => {
    const nomes = Array.from(
      new Set(this.agendamentos().map((a) => a.profissional))
    );

    return nomes.sort((a, b) => a.localeCompare(b));
  });

  // Contadores
  readonly totalTodos = computed(() => this.agendamentos().length);

  readonly totalPendentes = computed(
    () => this.agendamentos().filter((a) => a.status === 'Pendente').length
  );

  readonly totalConfirmados = computed(
    () => this.agendamentos().filter((a) => a.status === 'Confirmado').length
  );

  readonly totalRealizados = computed(
    () => this.agendamentos().filter((a) => a.status === 'Realizado').length
  );

  readonly totalCancelados = computed(
    () => this.agendamentos().filter((a) => a.status === 'Cancelado').length
  );

  // Filtra os agendamentos no front (inclui busca por paciente, protocolo e cidade sem acento)
  readonly agendamentosFiltrados = computed(() => {
    const busca = this.normalizarTexto(this.termoBusca());
    const hosp = this.hospitalSelecionado();
    const prof = this.profissionalSelecionado();
    const data = this.dataFiltro().trim();
    const status = this.filtroStatus();

    return this.agendamentos().filter((item) => {
      if (status !== 'TODOS' && item.status !== status) {
        return false;
      }

      if (hosp !== 'TODOS' && item.hospital !== hosp) {
        return false;
      }

      if (prof !== 'TODOS' && item.profissional !== prof) {
        return false;
      }

      if (data && item.dataIso !== data) {
        return false;
      }

      if (busca) {
        const matchPaciente = this.normalizarTexto(item.paciente).includes(busca);
        const matchProtocolo = this.normalizarTexto(item.protocolo).includes(busca);
        const matchCidade = this.normalizarTexto(item.cidade).includes(busca);

        return matchPaciente || matchProtocolo || matchCidade;
      }

      return true;
    });
  });

  // Seleciona o filtro de status
  selecionarStatus(status: FiltroStatusAgenda) {
    this.filtroStatus.set(status);
  }

  // Exibe mensagens na tela
  private async mostrarToast(mensagem: string) {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2500,
      position: 'bottom',
    });

    await toast.present();
  }

}