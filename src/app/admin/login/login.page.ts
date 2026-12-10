import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})


export class LoginPage implements OnInit {
  modo: 'entrar' | 'cadastrar' = 'entrar';

  // Campos de Login
  email: string = '';
  senha: string = '';
  mostrarSenha: boolean = false;

  // Campos de Cadastro
  nomeCadastro: string = '';
  emailCadastro: string = '';
  senhaCadastro: string = '';
  mostrarSenhaCadastro: boolean = false;

  carregando: boolean = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    private toastController: ToastController
  ) {}

  ngOnInit() {}

  selecionarModo(novoModo: 'entrar' | 'cadastrar') {
    this.modo = novoModo;
  }

  alternarVisibilidadeSenha() {
    this.mostrarSenha = !this.mostrarSenha;
  }

  voltarParaPaciente() {
    this.router.navigate(['/login']);
  }

  irParaCadastro() {
    this.router.navigate(['/admin/cadastro']);
  }

  private async exibirToast(mensagem: string, cor: 'success' | 'danger' = 'danger') {
    const toast = await this.toastController.create({
      message: mensagem,
      duration: 3000,
      color: cor,
      position: 'bottom',
    });
    await toast.present();
  }

  async entrar() {
    if (this.carregando) {
      return;
    }

    const emailLimpo = this.email.trim();
    if (!emailLimpo || !this.senha) {
      await this.exibirToast('Informe seu e-mail institucional e senha.', 'danger');
      return;
    }

    this.carregando = true;
    this.authService.loginAdmin({ email: emailLimpo, senha: this.senha }).subscribe({
      next: async (sessao) => {
        this.carregando = false;
        if (sessao?.autenticado && sessao.perfil === 'ROLE_ADMIN') {
          this.router.navigate(['/admin']);
        } else {
          await this.exibirToast('Acesso restrito a administradores.', 'danger');
        }
      },
      error: async (err) => {
        this.carregando = false;
        const msgErro =
          err?.error?.message ||
          (typeof err?.error === 'string' ? err.error : null) ||
          'E-mail institucional ou senha inválidos.';
        await this.exibirToast(msgErro, 'danger');
      },
    });
  }
}
