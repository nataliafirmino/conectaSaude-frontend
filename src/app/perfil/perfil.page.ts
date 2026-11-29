import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, SessaoUsuario } from '../services/auth.service';
import {
  PacienteService,
  PacienteResponse,
  PacienteAtualizacaoPayload
} from '../services/paciente.service';

export interface PerfilUsuarioView {
  nome: string;
  subtitulo: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  email: string;
  cidade: string;
}

export interface FormEdicaoPaciente {
  nome: string;
  dataNascimentoIso: string; 
  telefone: string;
  email: string;
  cidadeOrigem: string;
}

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
  standalone: false
})
export class PerfilPage {
  readonly carregando = signal<boolean>(true);
  readonly erroCarregamento = signal<string>('');
  readonly saindo = signal<boolean>(false);

  readonly editando = signal<boolean>(false);
  readonly salvando = signal<boolean>(false);
  readonly erroEdicao = signal<string>('');
  readonly mensagemSucesso = signal<string>('');
  readonly idPacienteLogado = signal<number | null>(null);

  readonly usuario = signal<PerfilUsuarioView>({
    nome: '',
    subtitulo: 'Paciente do Conecta Saúde PE',
    cpf: '',
    dataNascimento: '',
    telefone: '',
    email: '',
    cidade: ''
  });

  readonly formEdicao = signal<FormEdicaoPaciente>({
    nome: '',
    dataNascimentoIso: '',
    telefone: '',
    email: '',
    cidadeOrigem: ''
  });

  constructor(
    private router: Router,
    private authService: AuthService,
    private pacienteService: PacienteService
  ) {}

  ionViewWillEnter() {
    this.mensagemSucesso.set('');
    this.editando.set(false);
    this.carregarPerfil();
  }

  carregarPerfil() {
    this.carregando.set(true);
    this.erroCarregamento.set('');

    const sessaoLocal = this.authService.getUsuarioLogado();
    const idSessao = sessaoLocal?.idPaciente ?? sessaoLocal?.id;

    if (sessaoLocal?.autenticado && idSessao) {
      this.idPacienteLogado.set(idSessao);
      this.buscarDadosPaciente(idSessao, sessaoLocal);
      return;
    }

    this.authService.obterSessao().subscribe({
      next: (sessao) => {
        const idObtido = sessao?.idPaciente ?? sessao?.id;
        if (!sessao?.autenticado || !idObtido) {
          this.carregando.set(false);
          this.router.navigate(['/login']);
          return;
        }
        this.idPacienteLogado.set(idObtido);
        this.buscarDadosPaciente(idObtido, sessao);
      },
      error: () => {
        this.carregando.set(false);
        this.erroCarregamento.set('Não foi possível verificar sua sessão.');
      }
    });
  }

  onInputTelefoneEdicao(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const rawValue = input?.value ?? '';
    const formatado = this.formatarTelefone(rawValue);

    if (input) {
      input.value = formatado;
    }

    this.editarCampo('telefone', formatado);
  }

  private formatarTelefone(telefone?: string): string {
    const digitos = (telefone || '').replace(/\D/g, '').slice(0, 11);
    if (!digitos) {
      return '';
    }

    if (digitos.length <= 2) {
      return `(${digitos}`;
    }

    if (digitos.length <= 6) {
      return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
    }

    if (digitos.length <= 10) {
      return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
    }

    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  }

  private buscarDadosPaciente(idPaciente: number, sessao: SessaoUsuario) {
    this.pacienteService.buscarPorId(idPaciente).subscribe({
      next: (paciente: PacienteResponse) => {
        const telefoneFormatado = paciente.telefone
          ? this.formatarTelefone(paciente.telefone)
          : 'Não informado';

        this.usuario.set({
          nome: paciente.nome || sessao.nome || 'Paciente',
          subtitulo: 'Paciente do Conecta Saúde PE',
          cpf: this.mascararCpf(paciente.cpf),
          dataNascimento: this.formatarDataNascimento(paciente.dataNascimento),
          telefone: telefoneFormatado,
          email: paciente.email || sessao.email || 'Não informado',
          cidade: paciente.cidadeOrigem || 'Não informada'
        });

        this.formEdicao.set({
          nome: paciente.nome || sessao.nome || '',
          dataNascimentoIso: this.paraDataIso(paciente.dataNascimento),
          telefone: paciente.telefone ? this.formatarTelefone(paciente.telefone) : '',
          email: paciente.email || sessao.email || '',
          cidadeOrigem: paciente.cidadeOrigem || ''
        });

        this.carregando.set(false);
      },
      error: () => {
        this.carregando.set(false);
        this.erroCarregamento.set('Não foi possível carregar seus dados do perfil.');
      }
    });
  }

  abrirEdicao() {
    this.mensagemSucesso.set('');
    this.erroEdicao.set('');

    const atual = this.usuario();
    this.formEdicao.set({
      nome: atual.nome === 'Paciente' ? '' : atual.nome,
      dataNascimentoIso: this.paraDataIso(atual.dataNascimento),
      telefone: atual.telefone === 'Não informado' ? '' : atual.telefone,
      email: atual.email === 'Não informado' ? '' : atual.email,
      cidadeOrigem: atual.cidade === 'Não informada' ? '' : atual.cidade
    });

    this.editando.set(true);
  }

  cancelarEdicao() {
    this.erroEdicao.set('');
    this.editando.set(false);
  }

  editarCampo<K extends keyof FormEdicaoPaciente>(campo: K, valor: string) {
    this.erroEdicao.set('');
    this.formEdicao.update((estado) => ({
      ...estado,
      [campo]: valor
    }));
  }

  salvarAlteracoes() {
    if (this.salvando()) {
      return;
    }

    const id = this.idPacienteLogado();
    if (!id) {
      this.erroEdicao.set('Sessão inválida. Faça login novamente.');
      return;
    }

    const form = this.formEdicao();
    const nome = form.nome.trim();
    const email = form.email.trim();
    const telefone = form.telefone.trim();
    const cidadeOrigem = form.cidadeOrigem.trim();

    if (!nome) {
      this.erroEdicao.set('Informe o seu nome completo.');
      return;
    }

    if (!form.dataNascimentoIso) {
      this.erroEdicao.set('Informe a sua data de nascimento.');
      return;
    }

    if (!telefone) {
      this.erroEdicao.set('Informe o seu telefone com DDD.');
      return;
    }

    if (!email || !email.includes('@')) {
      this.erroEdicao.set('Informe um e-mail válido.');
      return;
    }

    if (!cidadeOrigem) {
      this.erroEdicao.set('Informe a sua cidade de origem.');
      return;
    }

    const payload: PacienteAtualizacaoPayload = {
      nome,
      dataNascimento: form.dataNascimentoIso,
      telefone,
      email,
      cidadeOrigem
    };

    this.salvando.set(true);
    this.erroEdicao.set('');

    this.pacienteService.atualizar(id, payload).subscribe({
      next: (atualizado: PacienteResponse) => {
        this.usuario.update((atual) => ({
          ...atual,
          nome: atualizado.nome || nome,
          dataNascimento: this.formatarDataNascimento(atualizado.dataNascimento || form.dataNascimentoIso),
          telefone: this.formatarTelefone(atualizado.telefone || telefone),
          email: atualizado.email || email,
          cidade: atualizado.cidadeOrigem || cidadeOrigem
        }));

        this.salvando.set(false);
        this.editando.set(false);
        this.mensagemSucesso.set('Dados pessoais atualizados com sucesso.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.erroEdicao.set(
          err?.error?.message || 'Não foi possível salvar suas alterações. Tente novamente.'
        );
      }
    });
  }

  private mascararCpf(cpf?: string): string {
    const digitos = (cpf || '').replace(/\D/g, '');
    if (digitos.length !== 11) {
      return cpf || '***.***.***-**';
    }
    return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
  }

  private formatarDataNascimento(data?: string): string {
    if (!data || data === 'Não informada') {
      return 'Não informada';
    }
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(data)) {
      return data;
    }
    const parteData = data.split('T')[0];
    const partes = parteData.split('-');
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return data;
  }

  private paraDataIso(data?: string): string {
    if (!data || data === 'Não informada') {
      return '';
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      return data;
    }
    const parteData = data.split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(parteData)) {
      return parteData;
    }
    const partesBarra = parteData.split('/');
    if (partesBarra.length === 3) {
      return `${partesBarra[2]}-${partesBarra[1]}-${partesBarra[0]}`;
    }
    return '';
  }

  sairDaConta() {
    if (this.saindo()) {
      return;
    }

    const confirmar = confirm('Deseja realmente sair da sua conta?');
    if (!confirmar) {
      return;
    }

    this.saindo.set(true);
    this.authService.logout().subscribe({
      next: () => {
        this.saindo.set(false);
        this.router.navigate(['/login']);
      },
      error: () => {
        this.saindo.set(false);
        this.router.navigate(['/login']);
      }
    });
  }

  irParaInicio() {
    this.router.navigate(['/home']);
  }

  irParaConsultas() {
    this.router.navigate(['/consultas']);
  }
}