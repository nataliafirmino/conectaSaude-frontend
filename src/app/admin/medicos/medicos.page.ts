import { Component, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  ToastController,
} from '@ionic/angular';
import {
  HospitalDTO,
  MedicoDTO,
  MedicoService,
} from '../../services/medico.service';

export type FiltroStatusMedico = 'TODOS' | 'ATIVOS' | 'INATIVOS';

export interface MedicoViewModel {
  id: number;
  nome: string;
  iniciais: string;
  crm: string;
  especialidade: string;
  hospital: string;
  idHospital: number;
  hospitaisIds: number[];
  disponibilidade: string;
  ativo: boolean;
}

@Component({
  selector: 'app-medicos',
  templateUrl: './medicos.page.html',
  styleUrls: ['./medicos.page.scss'],
  standalone: false,
})
export class MedicosPage {
  readonly termoBusca = signal<string>('');
  readonly hospitalSelecionado = signal<string>('TODOS');
  readonly filtroStatus = signal<FiltroStatusMedico>('TODOS');
  readonly carregando = signal<boolean>(false);

  readonly hospitais = signal<HospitalDTO[]>([]);
  readonly medicosRaw = signal<MedicoDTO[]>([]);

  // Estado e campos do modal "Cadastrar médico"
  modalCadastroAberto = false;
  salvandoCadastro = false;

  readonly hospitalModalId = signal<number | null>(null);

  novoMedico = {
    nome: '',
    ufCrm: '',
    crm: '',
    situacao: 'ATIVO' as 'ATIVO' | 'INATIVO',
    idHospital: null as number | null,
    especialidade: '',
  };

  readonly especialidadesModal = computed<string[]>(() => {
    const idHosp = this.hospitalModalId();
    if (!idHosp) {
      return [];
    }

    const hospital = this.hospitais().find((h) => h.id === idHosp);
    const bruto = hospital?.especialidades;

    if (!bruto) {
      return [];
    }

    const lista = Array.isArray(bruto)
      ? bruto
      : bruto.split(',').map((item) => item.trim()).filter(Boolean);

    return Array.from(new Set(lista)).sort((a, b) => a.localeCompare(b));
  });

  diasAtendimentoModal = [
    { label: 'Seg', selecionado: false },
    { label: 'Ter', selecionado: false },
    { label: 'Qua', selecionado: false },
    { label: 'Qui', selecionado: false },
    { label: 'Sex', selecionado: false },
    { label: 'Sáb', selecionado: false },
  ];

  readonly hospitaisAtivosModal = computed(() =>
    this.hospitais().filter((h) => h.ativo)
  );

  readonly hospitaisOpcoes = computed(() => {
    const nomes = Array.from(new Set(this.hospitais().map((h) => h.nome)));
    return nomes.sort((a, b) => a.localeCompare(b));
  });

  readonly medicos = computed<MedicoViewModel[]>(() => {
    const listaHospitais = this.hospitais();
    return this.medicosRaw().map((m) =>
      this.mapearParaViewModel(m, listaHospitais)
    );
  });

  readonly totalTodos = computed(() => this.medicos().length);
  readonly totalAtivos = computed(() => this.medicos().filter((m) => m.ativo).length);
  readonly totalInativos = computed(() => this.medicos().filter((m) => !m.ativo).length);

  readonly medicosFiltrados = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    const hosp = this.hospitalSelecionado();
    const status = this.filtroStatus();

    return this.medicos().filter((m) => {
      if (status === 'ATIVOS' && !m.ativo) {
        return false;
      }
      if (status === 'INATIVOS' && m.ativo) {
        return false;
      }
      if (hosp !== 'TODOS' && !m.hospital.includes(hosp)) {
        return false;
      }
      if (busca) {
        const matchNome = m.nome.toLowerCase().includes(busca);
        const matchCrm = m.crm.toLowerCase().includes(busca);
        const matchEsp = m.especialidade.toLowerCase().includes(busca);
        return matchNome || matchCrm || matchEsp;
      }
      return true;
    });
  });

  constructor(
    private router: Router,
    private medicoService: MedicoService,
    private actionSheetCtrl: ActionSheetController,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    this.carregarDados();
  }

  carregarDados() {
    this.carregarHospitais();
    this.carregarMedicos();
  }

  carregarHospitais() {
    this.medicoService.listarHospitais().subscribe({
      next: (lista) => {
        this.hospitais.set(lista ?? []);
      },
      error: async (err) => {
        console.error('Erro ao buscar hospitais:', err);
        await this.mostrarToast(
          this.extrairMensagemErro(err, 'Erro ao carregar hospitais.')
        );
      },
    });
  }

  carregarMedicos() {
    this.carregando.set(true);
    this.medicoService.listarMedicos().subscribe({
      next: (lista) => {
        this.medicosRaw.set(lista ?? []);
        this.carregando.set(false);
      },
      error: async (err) => {
        console.error('Erro ao buscar médicos:', err);
        this.carregando.set(false);
        await this.mostrarToast(
          this.extrairMensagemErro(err, 'Erro ao carregar médicos.')
        );
      },
    });
  }

  private mapearParaViewModel(
    dto: MedicoDTO,
    listaHospitais: HospitalDTO[]
  ): MedicoViewModel {
    const ids =
      dto.hospitaisIds && dto.hospitaisIds.length > 0
        ? dto.hospitaisIds
        : dto.idHospital
        ? [dto.idHospital]
        : [];

    const nomesHospitais = ids
      .map((id) => listaHospitais.find((h) => h.id === id)?.nome)
      .filter((nome): nome is string => Boolean(nome));

    return {
      id: dto.id ?? 0,
      nome: dto.nome,
      iniciais: this.gerarIniciais(dto.nome),
      crm: dto.crm,
      especialidade: dto.especialidade,
      hospital:
        nomesHospitais.length > 0
          ? nomesHospitais.join(' · ')
          : 'Sem hospital vinculado',
      idHospital: dto.idHospital ?? ids[0] ?? 0,
      hospitaisIds: ids,
      disponibilidade: dto.ativo ? 'Disponível para agendamento' : 'Atendimento suspenso',
      ativo: Boolean(dto.ativo),
    };
  }

  private gerarIniciais(nome: string): string {
    const partes = nome
      .replace(/^(dr\.?|dra\.?)\s+/i, '')
      .trim()
      .split(/\s+/);
    if (partes.length === 0) return 'MD';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
  }

  private extrairMensagemErro(err: any, padrao: string): string {
    return (
      err?.error?.message ||
      err?.error?.mensagem ||
      (typeof err?.error === 'string' ? err.error : null) ||
      padrao
    );
  }

  private async mostrarToast(mensagem: string) {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2600,
      position: 'bottom',
    });
    await toast.present();
  }

  selecionarStatus(status: FiltroStatusMedico) {
    this.filtroStatus.set(status);
  }

  // Abre o modal HTML "Cadastrar médico"
  async cadastrarMedicoMock() {
    if (this.hospitaisAtivosModal().length === 0) {
      await this.mostrarToast('Cadastre ao menos um hospital ativo antes de vincular um médico.');
      return;
    }

    this.hospitalModalId.set(null);
    this.novoMedico = {
      nome: '',
      ufCrm: '',
      crm: '',
      situacao: 'ATIVO',
      idHospital: null,
      especialidade: '',
    };
    this.diasAtendimentoModal.forEach((d) => (d.selecionado = false));
    this.modalCadastroAberto = true;
  }

  fecharModalCadastro() {
    this.modalCadastroAberto = false;
  }

  formatarUfCrm(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const limpo = (input?.value ?? this.novoMedico.ufCrm ?? '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase()
      .slice(0, 2);

    this.novoMedico.ufCrm = limpo;
    if (input) {
      input.value = limpo;
    }
  }

  aoSelecionarHospitalModal(idHospital: number | null) {
    this.hospitalModalId.set(idHospital);
    this.novoMedico.idHospital = idHospital;
    this.novoMedico.especialidade = '';
  }

  async confirmarCadastroMedico() {
    if (this.salvandoCadastro) {
      return;
    }

    const nomeLimpo = this.novoMedico.nome.trim();
    const ufLimpa = this.novoMedico.ufCrm.replace(/[^a-zA-Z]/g, '').toUpperCase();
    const crmDigitos = this.novoMedico.crm.replace(/\D/g, '');
    const idHospital = this.hospitalModalId();
    const diasSelecionados = this.diasAtendimentoModal
      .filter((d) => d.selecionado)
      .map((d) => d.label);

    if (!nomeLimpo) {
      await this.mostrarToast('Informe o nome do profissional.');
      return;
    }

    if (ufLimpa.length !== 2) {
      await this.mostrarToast('Informe a UF do CRM com 2 letras (ex.: PE, SP).');
      return;
    }

    if (crmDigitos.length < 4 || crmDigitos.length > 6) {
      await this.mostrarToast('Informe o CRM com 4 a 6 dígitos, sem pontuação.');
      return;
    }

    if (!idHospital) {
      await this.mostrarToast('Selecione um hospital vinculado.');
      return;
    }

    if (!this.novoMedico.especialidade) {
      await this.mostrarToast('Selecione uma especialidade.');
      return;
    }

    if (diasSelecionados.length === 0) {
      await this.mostrarToast('Selecione pelo menos um dia de atendimento.');
      return;
    }

    const payload: MedicoDTO = {
      nome: nomeLimpo,
      crm: `CRM/${ufLimpa} ${crmDigitos}`,
      especialidade: this.novoMedico.especialidade,
      idHospital,
      hospitaisIds: [idHospital],
      ativo: this.novoMedico.situacao === 'ATIVO',
    };

    this.salvandoCadastro = true;
    this.medicoService.criarMedico(payload).subscribe({
      next: async () => {
        this.salvandoCadastro = false;
        this.modalCadastroAberto = false;
        await this.mostrarToast('Médico cadastrado com sucesso!');
        this.carregarMedicos();
      },
      error: async (err) => {
        this.salvandoCadastro = false;
        await this.mostrarToast(
          this.extrairMensagemErro(err, 'Não foi possível cadastrar o médico.')
        );
      },
    });
  }

  async abrirFormularioMedico(medicoEdicao?: MedicoViewModel) {
    const hospitaisAtivos = this.hospitais().filter((h) => h.ativo);

    if (hospitaisAtivos.length === 0) {
      await this.mostrarToast('Cadastre ao menos um hospital ativo antes de vincular um médico.');
      return;
    }

    const alertDados = await this.alertCtrl.create({
      header: medicoEdicao ? 'Editar médico' : 'Cadastrar médico',
      inputs: [
        {
          name: 'nome',
          type: 'text',
          placeholder: 'Nome completo (ex.: Dra. Mariana Costa)',
          value: medicoEdicao?.nome ?? '',
        },
        {
          name: 'crm',
          type: 'text',
          placeholder: 'CRM (ex.: CRM/PE 18420)',
          value: medicoEdicao?.crm ?? '',
        },
        {
          name: 'especialidade',
          type: 'text',
          placeholder: 'Especialidade (ex.: Cardiologia)',
          value: medicoEdicao?.especialidade ?? '',
        },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Próximo',
          handler: (dados) => {
            if (!dados.nome?.trim() || !dados.crm?.trim() || !dados.especialidade?.trim()) {
              this.mostrarToast('Preencha nome, CRM e especialidade.');
              return false;
            }
            this.selecionarHospitaisMedico(dados, hospitaisAtivos, medicoEdicao);
            return true;
          },
        },
      ],
    });

    await alertDados.present();
  }

  private async selecionarHospitaisMedico(
    dados: { nome: string; crm: string; especialidade: string },
    hospitaisAtivos: HospitalDTO[],
    medicoEdicao?: MedicoViewModel
  ) {
    const alertHospitais = await this.alertCtrl.create({
      header: 'Hospitais de atendimento',
      subHeader: 'Selecione um ou mais hospitais',
      inputs: hospitaisAtivos.map((h) => ({
        name: `hosp_${h.id}`,
        type: 'checkbox' as const,
        label: h.nome,
        value: h.id,
        checked: medicoEdicao
          ? medicoEdicao.hospitaisIds.includes(h.id)
          : h.id === hospitaisAtivos[0].id,
      })),
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Salvar',
          handler: (idsSelecionados: number[]) => {
            if (!idsSelecionados || idsSelecionados.length === 0) {
              this.mostrarToast('Selecione pelo menos um hospital.');
              return false;
            }

            const payload: MedicoDTO = {
              nome: dados.nome.trim(),
              crm: dados.crm.trim(),
              especialidade: dados.especialidade.trim(),
              idHospital: idsSelecionados[0],
              hospitaisIds: idsSelecionados,
              ativo: medicoEdicao ? medicoEdicao.ativo : true,
            };

            if (medicoEdicao) {
              this.salvarEdicaoMedico(medicoEdicao.id, payload);
            } else {
              this.salvarNovoMedico(payload);
            }
            return true;
          },
        },
      ],
    });

    await alertHospitais.present();
  }

  private salvarNovoMedico(payload: MedicoDTO) {
    this.medicoService.criarMedico(payload).subscribe({
      next: async () => {
        await this.mostrarToast('Médico cadastrado com sucesso!');
        this.carregarMedicos();
      },
      error: async (err) => {
        await this.mostrarToast(
          this.extrairMensagemErro(err, 'Não foi possível cadastrar o médico.')
        );
      },
    });
  }

  private salvarEdicaoMedico(id: number, payload: MedicoDTO) {
    this.medicoService.atualizarMedico(id, payload).subscribe({
      next: async () => {
        await this.mostrarToast('Dados do médico atualizados!');
        this.carregarMedicos();
      },
      error: async (err) => {
        await this.mostrarToast(
          this.extrairMensagemErro(err, 'Não foi possível atualizar o médico.')
        );
      },
    });
  }

  async abrirAcoesMedico(medico: MedicoViewModel) {
    const botoes: any[] = [
      {
        text: 'Editar dados e hospitais',
        handler: () => {
          this.abrirFormularioMedico(medico);
        },
      },
    ];

    if (medico.ativo) {
      botoes.push({
        text: 'Desativar médico',
        role: 'destructive',
        handler: () => {
          this.desativarMedico(medico.id);
        },
      });
    } else {
      botoes.push({
        text: 'Reativar médico',
        handler: () => {
          this.reativarMedico(medico);
        },
      });
    }

    botoes.push({
      text: 'Cancelar',
      role: 'cancel',
    });

    const sheet = await this.actionSheetCtrl.create({
      header: medico.nome,
      subHeader: `${medico.crm} · ${medico.especialidade}`,
      buttons: botoes,
    });
    await sheet.present();
  }

  private desativarMedico(id: number) {
    this.medicoService.desativarMedico(id).subscribe({
      next: async () => {
        await this.mostrarToast('Médico marcado como inativo.');
        this.carregarMedicos();
      },
      error: async (err) => {
        await this.mostrarToast(
          this.extrairMensagemErro(
            err,
            'Não foi possível desativar o médico (verifique se há consultas ativas).'
          )
        );
      },
    });
  }

  private reativarMedico(medico: MedicoViewModel) {
    const payload: MedicoDTO = {
      nome: medico.nome,
      crm: medico.crm,
      especialidade: medico.especialidade,
      idHospital: medico.idHospital,
      hospitaisIds: medico.hospitaisIds,
      ativo: true,
    };

    this.medicoService.atualizarMedico(medico.id, payload).subscribe({
      next: async () => {
        await this.mostrarToast('Médico reativado com sucesso!');
        this.carregarMedicos();
      },
      error: async (err) => {
        await this.mostrarToast(
          this.extrairMensagemErro(err, 'Não foi possível reativar o médico.')
        );
      },
    });
  }

  irParaInicio() {
    this.router.navigate(['/admin']);
  }

  irParaAgenda() {
    this.router.navigate(['/admin/agendamentos']);
  }

  irParaHospitais() {
    this.router.navigate(['/admin/hospitais']);
  }
}