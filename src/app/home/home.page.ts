import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, SessaoUsuario } from '../services/auth.service';
import { ConsultaService, ConsultaResponse } from '../services/consulta.service';

interface ProximoAgendamento {
  tipo: string;
  ehExame: boolean;
  icone: string;
  status: string;
  hospital: string;
  medico: string;
  especialidade: string;
  data: string;
  horario: string;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  usuarioNome = this.authService.usuarioNome;

  proximoAgendamento = signal<ProximoAgendamento | null>(null);
  carregandoProximo = signal(false);
  mensagemErro = signal('');

  constructor(
    private router: Router,
    private authService: AuthService,
    private consultaService: ConsultaService
  ) {}

  ionViewWillEnter(): void {
    this.carregarSessao();
  }

  carregarSessao(): void {
    const sessao = this.authService.getUsuarioLogado();

    if (sessao) {
      this.processarSessao(sessao);
      return;
    }

    this.authService.obterSessao().subscribe({
      next: (sessaoObtida) => {
        this.processarSessao(sessaoObtida);
      },
      error: (erro) => {
        console.error('Erro ao recuperar sessão:', erro);
        this.mensagemErro.set('Não foi possível recuperar seus dados.');
      },
    });
  }

  processarSessao(sessao: SessaoUsuario): void {
    const idPaciente = sessao.idPaciente ?? sessao.id;

    if (!sessao.autenticado || !idPaciente) {
      this.proximoAgendamento.set(null);
      return;
    }

    this.carregarProximoAgendamento(idPaciente);
  }

  carregarProximoAgendamento(idPaciente: number): void {
    this.carregandoProximo.set(true);
    this.mensagemErro.set('');

    this.consultaService.listarPorPaciente(idPaciente).subscribe({
      next: (consultas) => {
        const agora = new Date();

        const proximasConsultas = (consultas ?? [])
          .filter((consulta) => {
            const status = String(consulta.status || '').trim().toUpperCase();
            const dataConsulta = this.converterDataHora(consulta);

            const ativo =
              status === 'AGENDADA' ||
              status === 'CONFIRMADA' ||
              status === 'PENDENTE';

            return (
              ativo &&
              !isNaN(dataConsulta.getTime()) &&
              dataConsulta.getTime() >= agora.getTime()
            );
          })
          .sort(
            (a, b) =>
              this.converterDataHora(a).getTime() -
              this.converterDataHora(b).getTime()
          );

        const proxima =
          proximasConsultas.length > 0
            ? this.converterAgendamento(proximasConsultas[0])
            : null;

        this.proximoAgendamento.set(proxima);
        this.carregandoProximo.set(false);
      },
      error: (erro) => {
        console.error('Erro ao carregar próximo agendamento:', erro);
        this.proximoAgendamento.set(null);
        this.mensagemErro.set('Não foi possível carregar seu próximo agendamento.');
        this.carregandoProximo.set(false);
      },
    });
  }

  converterAgendamento(consulta: any): ProximoAgendamento {
    const tipoBruto = String(consulta?.tipo || '').trim();
    const ehExame = tipoBruto.toUpperCase().includes('EXAME');
    const statusUpper = String(consulta?.status || 'AGENDADA').trim().toUpperCase();

    let statusFormatado = 'Agendado';
    if (statusUpper.includes('CONF')) statusFormatado = 'Confirmado';
    else if (statusUpper.includes('PEND')) statusFormatado = 'Pendente';

    const exameOuEspecialidade =
      consulta?.exame ||
      consulta?.especialidadeMedico ||
      consulta?.especialidade ||
      (ehExame ? 'Exame' : 'Consulta médica');

    const profissionalOuEquipe =
      consulta?.nomeMedico ||
      (ehExame ? 'Equipe de Diagnóstico' : 'Profissional não informado');

    return {
      tipo: ehExame ? 'Exame' : tipoBruto || 'Consulta médica',
      ehExame,
      icone: ehExame ? 'clipboard-outline' : 'medkit-outline',
      status: statusFormatado,
      hospital: consulta?.nomeHospital || 'Unidade de saúde',
      medico: profissionalOuEquipe,
      especialidade: exameOuEspecialidade,
      data: this.formatarData(consulta?.dataAgendamento),
      horario: consulta?.horaAgendamento
        ? String(consulta.horaAgendamento).substring(0, 5)
        : '--:--',
    };
  }

  converterDataHora(consulta: ConsultaResponse): Date {
    const data = String(consulta?.dataAgendamento || '').substring(0, 10);
    const horario = String(consulta?.horaAgendamento || '00:00').substring(0, 5);

    const [ano, mes, dia] = data.split('-').map(Number);
    const [hora, minuto] = horario.split(':').map(Number);

    return new Date(ano, (mes || 1) - 1, dia || 1, hora || 0, minuto || 0);
  }

  formatarData(data?: string): string {
    if (!data) return 'Data não informada';

    const [ano, mes, dia] = data.substring(0, 10).split('-').map(Number);
    const dataFormatada = new Date(ano, (mes || 1) - 1, dia || 1);

    if (isNaN(dataFormatada.getTime())) return data;

    return dataFormatada.toLocaleDateString('pt-BR', {
      day: 'numeric',
      month: 'long',
    });
  }
}