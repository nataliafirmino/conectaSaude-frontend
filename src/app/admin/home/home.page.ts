import { Component, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';

export interface ProximoAtendimentoView {
  id: number;
  iniciais: string;
  paciente: string;
  cidade: string;
  status: string;
  especialidadeETipo: string;
  hospital: string;
  dataCurta: string;
  hora: string;
}

export interface SituacaoAgendaItem {
  status: string;
  quantidade: number;
  percentual: number;
}

export interface UnidadeRedeView {
  id: number;
  nome: string;
  bairro: string;
  medicosAtivos: number;
}

interface ConsultaApi {
  id: number;
  status?: string;
  tipoAtendimento?: string;
  tipo?: string;
  especialidade?: string;
  especialidadeMedico?: string;
  dataHora?: string;
  dataAgendamento?: string;
  horaAgendamento?: string;
  data?: string;
  hora?: string;
  paciente?: { id?: number; nome?: string; cidadeOrigem?: string; cidade?: string };
  nomePaciente?: string;
  cidadePaciente?: string;
  hospital?: { id?: number; nome?: string; endereco?: string; bairro?: string };
  nomeHospital?: string;
  medico?: { id?: number; nome?: string; especialidade?: string };
  nomeMedico?: string;
}

interface HospitalApi {
  id: number;
  nome: string;
  endereco?: string;
  ativo?: boolean;
}

interface MedicoApi {
  id: number;
  nome: string;
  especialidade?: string;
  ativo?: boolean;
  idHospital?: number;
  hospitaisIds?: number[];
  hospital?: { id?: number };
}

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  private readonly apiUrl = environment.apiUrl;

  readonly carregando = signal<boolean>(true);
  readonly erroCarregamento = signal<string>('');
  readonly nomeAdmin = signal<string>('Administrador');
  readonly saindo = signal<boolean>(false);

  readonly metricas = signal({
    agendamentos: 0,
    aguardandoConfirmacao: 0,
    hospitaisAtivos: 0,
    totalHospitais: 0,
    medicosAtivos: 0,
    totalMedicos: 0,
  });

  readonly proximoAtendimento = signal<ProximoAtendimentoView | null>(null);
  readonly situacaoAgenda = signal<SituacaoAgendaItem[]>([]);
  readonly unidadesRede = signal<UnidadeRedeView[]>([]);

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController
  ) {}

  ngOnInit() {
    this.carregarDadosHome(false);
  }

  ionViewWillEnter() {
    this.carregarDadosHome(false);
  }

  carregarDadosHome(exibirAviso = false) {
    this.carregando.set(true);
    this.erroCarregamento.set('');

    this.preencherAdminLogado();

    const opts = { withCredentials: true };

    forkJoin({
      consultas: this.http
        .get<ConsultaApi[]>(`${this.apiUrl}/consulta`, opts)
        .pipe(catchError(() => of([] as ConsultaApi[]))),
      hospitais: this.http
        .get<HospitalApi[]>(`${this.apiUrl}/hospital`, opts)
        .pipe(catchError(() => of([] as HospitalApi[]))),
      medicos: this.http
        .get<MedicoApi[]>(`${this.apiUrl}/medico`, opts)
        .pipe(catchError(() => of([] as MedicoApi[]))),
    }).subscribe({
      next: async ({ consultas, hospitais, medicos }) => {
        this.processarDados(consultas ?? [], hospitais ?? [], medicos ?? []);
        this.carregando.set(false);
        if (exibirAviso) {
          await this.mostrarToast('Indicadores atualizados.');
        }
      },
      error: () => {
        this.carregando.set(false);
        this.erroCarregamento.set('Não foi possível carregar os dados da visão geral.');
      },
    });
  }

  private preencherAdminLogado() {
    const local = this.authService.getUsuarioLogado?.();
    if (local?.nome) {
      this.nomeAdmin.set(local.nome);
      return;
    }

    this.authService.obterSessao?.().subscribe({
      next: (sessao) => {
        if (sessao?.autenticado && sessao.nome) {
          this.nomeAdmin.set(sessao.nome);
        }
      },
      error: () => {},
    });
  }

  private processarDados(
    consultas: ConsultaApi[],
    hospitais: HospitalApi[],
    medicos: MedicoApi[]
  ) {
    const totalConsultas = consultas.length;
    const pendentes = consultas.filter((c) => this.normalizarStatus(c.status) === 'Pendente').length;
    const confirmados = consultas.filter((c) => this.normalizarStatus(c.status) === 'Confirmado').length;
    const realizados = consultas.filter((c) => this.normalizarStatus(c.status) === 'Realizado').length;
    const cancelados = consultas.filter((c) => this.normalizarStatus(c.status) === 'Cancelado').length;

    const hospAtivos = hospitais.filter((h) => h.ativo !== false).length;
    const medAtivos = medicos.filter((m) => m.ativo !== false).length;

    this.metricas.set({
      agendamentos: totalConsultas,
      aguardandoConfirmacao: pendentes,
      hospitaisAtivos: hospAtivos,
      totalHospitais: hospitais.length,
      medicosAtivos: medAtivos,
      totalMedicos: medicos.length,
    });

    const pct = (qtd: number) =>
      totalConsultas > 0 ? Math.round((qtd / totalConsultas) * 100) : 0;

    this.situacaoAgenda.set([
      { status: 'Pendente', quantidade: pendentes, percentual: pct(pendentes) },
      { status: 'Confirmado', quantidade: confirmados, percentual: pct(confirmados) },
      { status: 'Realizado', quantidade: realizados, percentual: pct(realizados) },
      { status: 'Cancelado', quantidade: cancelados, percentual: pct(cancelados) },
    ]);

    this.proximoAtendimento.set(this.escolherProximoAtendimento(consultas));

    const unidades: UnidadeRedeView[] = hospitais.slice(0, 3).map((h) => {
      const qtdMedicosAtivos = medicos.filter((m) => {
        if (m.ativo === false) return false;
        if (m.idHospital === h.id || m.hospital?.id === h.id) return true;
        return Array.isArray(m.hospitaisIds) && m.hospitaisIds.includes(h.id);
      }).length;

      return {
        id: h.id,
        nome: h.nome,
        bairro: this.extrairBairro(h.endereco),
        medicosAtivos: qtdMedicosAtivos,
      };
    });

    this.unidadesRede.set(unidades);
  }

  private timestampConsulta(c: ConsultaApi): number {
    const dataParte = (c.dataAgendamento || c.data || '').split('T')[0];
    const horaParte = (c.horaAgendamento || c.hora || '00:00').slice(0, 5);
    const combinado = c.dataHora || (dataParte ? `${dataParte}T${horaParte}:00` : '');
    const ts = Date.parse(combinado);
    return Number.isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts;
  }

  private escolherProximoAtendimento(consultas: ConsultaApi[]): ProximoAtendimentoView | null {
    if (!consultas.length) {
      return null;
    }

    // Exibe somente agendamentos com status Pendente
    const somentePendentes = consultas.filter(
      (c) => this.normalizarStatus(c.status) === 'Pendente'
    );

    if (!somentePendentes.length) {
      return null;
    }

    const ordenada = [...somentePendentes].sort(
      (a, b) => this.timestampConsulta(a) - this.timestampConsulta(b)
    );

    const item = ordenada[0];
    const nomePaciente = item.paciente?.nome || item.nomePaciente || 'Paciente';
    const partesNome = nomePaciente.trim().split(/\s+/);
    const iniciais =
      partesNome.length === 1
        ? partesNome[0].slice(0, 2).toUpperCase()
        : `${partesNome[0][0] ?? ''}${partesNome[partesNome.length - 1][0] ?? ''}`.toUpperCase();

    const esp =
      item.especialidadeMedico ||
      item.especialidade ||
      item.medico?.especialidade ||
      'Atendimento';
    const tipo = item.tipoAtendimento || item.tipo || 'Consulta';
    const dataRef = item.dataAgendamento || item.data;
    const horaRef = item.horaAgendamento || item.hora;
    const { dataCurta, hora } = this.formatarDataHora(item.dataHora, dataRef, horaRef);

    return {
      id: item.id,
      iniciais,
      paciente: nomePaciente,
      cidade:
        item.paciente?.cidadeOrigem ||
        item.paciente?.cidade ||
        item.cidadePaciente ||
        'Pernambuco, PE',
      status: 'Pendente',
      especialidadeETipo: `${esp} · ${tipo}`,
      hospital: item.hospital?.nome || item.nomeHospital || 'Unidade da rede',
      dataCurta,
      hora,
    };
  }

  private normalizarStatus(status?: string): string {
    const s = (status || '').toUpperCase();
    if (s.includes('PEND') || s === 'AGENDADA') return 'Pendente';
    if (s.includes('CONF')) return 'Confirmado';
    if (s.includes('REAL') || s.includes('CONCL')) return 'Realizado';
    if (s.includes('CANC')) return 'Cancelado';
    return status || 'Pendente';
  }

  private extrairBairro(endereco?: string): string {
    if (!endereco) return 'Recife, PE';
    const aposTraco = endereco.split('-')[1] || endereco;
    return aposTraco.split(',')[0].trim() || 'Recife, PE';
  }

  private formatarDataHora(
    dataHora?: string,
    dataIso?: string,
    horaFixa?: string
  ): { dataCurta: string; hora: string } {
    const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const raw = dataHora || dataIso;
    const horaFormatada = horaFixa ? horaFixa.slice(0, 5) : undefined;

    if (!raw) {
      return { dataCurta: 'A definir', hora: horaFormatada || '--:--' };
    }

    const normalizada = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00` : raw;
    const dt = new Date(normalizada);
    if (!Number.isNaN(dt.getTime())) {
      const dia = String(dt.getDate()).padStart(2, '0');
      const mes = meses[dt.getMonth()] || '';
      const hora =
        horaFormatada ||
        (raw.includes('T')
          ? `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
          : '--:--');
      return { dataCurta: `${dia} de ${mes}`, hora };
    }

    return { dataCurta: raw, hora: horaFixa || '--:--' };
  }

  private async mostrarToast(mensagem: string) {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2000,
      position: 'bottom',
    });
    await toast.present();
  }

  async sair() {
    if (this.saindo()) {
      return;
    }

    const confirmar = confirm('Deseja realmente sair da área administrativa?');
    if (!confirmar) {
      return;
    }

    this.saindo.set(true);
    this.authService.logout().subscribe({
      next: async () => {
        this.saindo.set(false);
        await this.mostrarToast('Sessão encerrada.');
        this.router.navigate(['/admin/login']);
      },
      error: async () => {
        this.saindo.set(false);
        this.router.navigate(['/admin/login']);
      },
    });
  }

  irParaAgenda() {
    this.router.navigate(['/admin/agendamentos']);
  }

  irParaHospitais() {
    this.router.navigate(['/admin/hospitais']);
  }

  irParaMedicos() {
    this.router.navigate(['/admin/medicos']);
  }

  acaoCadastroHospital() {
    this.router.navigate(['/admin/hospitais'], { queryParams: { novo: 'true' } });
  }

  acaoCadastroMedico() {
    this.router.navigate(['/admin/medicos'], { queryParams: { novo: 'true' } });
  }
}