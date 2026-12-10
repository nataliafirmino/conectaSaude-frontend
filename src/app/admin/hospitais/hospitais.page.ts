import { Component, OnInit, computed, signal } from '@angular/core';
import { ActionSheetController, ToastController } from '@ionic/angular';
import { HospitalDTO, HospitalService } from '../../services/hospital.service';

export type FiltroStatusHospital = 'TODOS' | 'ATIVOS' | 'INATIVOS';

export interface HospitalAdminItem {
  id: number;
  nome: string;
  endereco: string;
  telefone: string;
  email?: string;
  especialidades: string[];
  totalMedicos: number;
  ativosNaAgenda: number;
  ativo: boolean;
}

const ESPECIALIDADES_PADRAO: string[] = [
  'Cardiologia',
  'Clínica geral',
  'Dermatologia',
  'Neurologia',
  'Oftalmologia',
  'Ortopedia',
  'Ultrassonografia',
];

@Component({
  selector: 'app-hospitais',
  templateUrl: './hospitais.page.html',
  styleUrls: ['./hospitais.page.scss'],
  standalone: false,
})
export class HospitaisPage implements OnInit {
  readonly termoBusca = signal<string>('');
  readonly filtroStatus = signal<FiltroStatusHospital>('TODOS');
  readonly carregando = signal<boolean>(false);
  readonly salvando = signal<boolean>(false);

  readonly modalCadastroAberto = signal<boolean>(false);
  readonly especialidadesDisponiveis = signal<string[]>(ESPECIALIDADES_PADRAO);

  readonly nomeUnidade = signal<string>('');
  readonly telefoneUnidade = signal<string>('');
  readonly enderecoUnidade = signal<string>('');
  readonly emailUnidade = signal<string>('');
  readonly situacaoUnidade = signal<'ATIVA' | 'INATIVA'>('ATIVA');
  readonly especialidadesSelecionadas = signal<string[]>([]);
  readonly tentouSalvarModal = signal<boolean>(false);

  readonly hospitais = signal<HospitalAdminItem[]>([]);

  readonly totalTodos = computed(() => this.hospitais().length);
  readonly totalAtivos = computed(() => this.hospitais().filter((h) => h.ativo).length);
  readonly totalInativos = computed(() => this.hospitais().filter((h) => !h.ativo).length);

  readonly hospitaisFiltrados = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    const status = this.filtroStatus();

    return this.hospitais().filter((h) => {
      if (status === 'ATIVOS' && !h.ativo) {
        return false;
      }
      if (status === 'INATIVOS' && h.ativo) {
        return false;
      }
      if (busca) {
        const matchNome = h.nome.toLowerCase().includes(busca);
        const matchEndereco = h.endereco.toLowerCase().includes(busca);
        return matchNome || matchEndereco;
      }
      return true;
    });
  });

  constructor(
    private hospitalService: HospitalService,
    private actionSheetCtrl: ActionSheetController,
    private toastCtrl: ToastController
  ) {}

  ngOnInit() {
    this.carregarHospitais();
  }

  ionViewWillEnter() {
    this.carregarHospitais();
  }

  private async mostrarToast(mensagem: string, cor: 'success' | 'danger' | 'medium' = 'medium') {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2600,
      color: cor,
      position: 'bottom',
    });
    await toast.present();
  }

  private mapearDtoParaItem(dto: HospitalDTO): HospitalAdminItem {
    return {
      id: dto.id ?? 0,
      nome: dto.nome,
      endereco: dto.endereco,
      telefone: dto.telefone,
      email: dto.email,
      especialidades: dto.especialidades ?? [],
      totalMedicos: 0,
      ativosNaAgenda: 0,
      ativo: dto.ativo ?? true,
    };
  }

  carregarHospitais() {
    this.carregando.set(true);
    this.hospitalService.listar().subscribe({
      next: (lista) => {
        const itens = (lista ?? []).map((dto) => this.mapearDtoParaItem(dto));
        this.hospitais.set(itens);
        this.carregando.set(false);
      },
      error: async (err) => {
        this.carregando.set(false);
        const msg = err?.error?.message || 'Não foi possível carregar os hospitais do servidor.';
        await this.mostrarToast(msg, 'danger');
      },
    });
  }

  selecionarStatus(status: FiltroStatusHospital) {
    this.filtroStatus.set(status);
  }

  abrirModalCadastro() {
    this.resetarFormularioModal();
    this.modalCadastroAberto.set(true);
  }

  fecharModalCadastro() {
    this.modalCadastroAberto.set(false);
    this.tentouSalvarModal.set(false);
  }

  private resetarFormularioModal() {
    this.nomeUnidade.set('');
    this.telefoneUnidade.set('');
    this.enderecoUnidade.set('');
    this.emailUnidade.set('');
    this.situacaoUnidade.set('ATIVA');
    this.especialidadesSelecionadas.set([]);
    this.tentouSalvarModal.set(false);
  }

  especialidadeMarcada(esp: string): boolean {
    return this.especialidadesSelecionadas().includes(esp);
  }

  alternarEspecialidade(esp: string) {
    this.especialidadesSelecionadas.update((atuais) =>
      atuais.includes(esp) ? atuais.filter((item) => item !== esp) : [...atuais, esp]
    );
  }

  async salvarNovoHospital() {
    this.tentouSalvarModal.set(true);

    const nome = this.nomeUnidade().trim();
    const telefone = this.telefoneUnidade().trim();
    const endereco = this.enderecoUnidade().trim();
    const email = this.emailUnidade().trim();
    const especialidades = [...this.especialidadesSelecionadas()];

    if (!nome || !telefone || !endereco || especialidades.length === 0) {
      await this.mostrarToast(
        'Preencha os campos obrigatórios e selecione ao menos uma especialidade.',
        'danger'
      );
      return;
    }

    if (this.salvando()) {
      return;
    }

    this.salvando.set(true);

    const payload: HospitalDTO = {
      nome,
      endereco,
      telefone,
      email: email || undefined,
      ativo: this.situacaoUnidade() === 'ATIVA',
      especialidades,
    };

    this.hospitalService.criar(payload).subscribe({
      next: async (criado) => {
        const novoItem = this.mapearDtoParaItem(criado);
        this.hospitais.update((lista) => [novoItem, ...lista]);
        this.salvando.set(false);
        this.modalCadastroAberto.set(false);
        this.tentouSalvarModal.set(false);
        await this.mostrarToast('Hospital cadastrado com sucesso!', 'success');
      },
      error: async (err) => {
        this.salvando.set(false);
        const msg =
          err?.error?.message ||
          'Erro ao cadastrar hospital. Verifique se você está autenticado como administrador.';
        await this.mostrarToast(msg, 'danger');
      },
    });
  }

  async abrirAcoesHospital(hospital: HospitalAdminItem) {
    const sheet = await this.actionSheetCtrl.create({
      header: hospital.nome,
      subHeader: `${hospital.endereco}`,
      buttons: [
        {
          text: hospital.ativo ? 'Marcar como inativo' : 'Marcar como ativo',
          handler: () => {
            this.alternarStatusHospital(hospital);
          },
        },
        {
          text: 'Cancelar',
          role: 'cancel',
        },
      ],
    });
    await sheet.present();
  }

  alternarStatusHospital(hospital: HospitalAdminItem) {
    if (hospital.ativo) {
      this.hospitalService.desativar(hospital.id).subscribe({
        next: async (atualizado) => {
          this.hospitais.update((lista) =>
            lista.map((h) => (h.id === hospital.id ? this.mapearDtoParaItem(atualizado) : h))
          );
          await this.mostrarToast('Hospital desativado com sucesso.', 'success');
        },
        error: async (err) => {
          const msg =
            err?.error?.message ||
            'Não foi possível desativar o hospital (verifique se há consultas pendentes).';
          await this.mostrarToast(msg, 'danger');
        },
      });
    } else {
      const payloadReativar: HospitalDTO = {
        id: hospital.id,
        nome: hospital.nome,
        endereco: hospital.endereco,
        telefone: hospital.telefone,
        email: hospital.email,
        especialidades: hospital.especialidades,
        ativo: true,
      };

      this.hospitalService.atualizar(hospital.id, payloadReativar).subscribe({
        next: async (atualizado) => {
          this.hospitais.update((lista) =>
            lista.map((h) => (h.id === hospital.id ? this.mapearDtoParaItem(atualizado) : h))
          );
          await this.mostrarToast('Hospital reativado com sucesso.', 'success');
        },
        error: async (err) => {
          const msg = err?.error?.message || 'Erro ao reativar o hospital.';
          await this.mostrarToast(msg, 'danger');
        },
      });
    }
  }
}