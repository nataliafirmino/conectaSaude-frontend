import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { AdminService } from '../../services/admin.service';

@Component({
  selector: 'app-cadastro',
  templateUrl: './cadastro.page.html',
  styleUrls: ['./cadastro.page.scss'],
  standalone: false,
})
export class CadastroPage implements OnInit {
  modo: 'entrar' | 'cadastrar' = 'cadastrar';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private toastController: ToastController,
    private adminService: AdminService
  ) { }

  cadastroAdminForm!: FormGroup;
  mostrarSenha: boolean = false;
  mostrarConfirmarSenha: boolean = false;
  enviando: boolean = false;

  instituicoes: string[] = [
    'Hospital da Restauração',
    'Hospital Agamenon Magalhães',
    'Hospital Getúlio Vargas',
    'Hospital Barão de Lucena',
    'Secretaria Estadual de Saúde - PE',
  ];

  selecionarModo(novoModo: 'entrar' | 'cadastrar') {
    this.modo = novoModo;
  }

  ngOnInit() {
    this.cadastroAdminForm = this.fb.group({
      nome: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      instituicao: ['', Validators.required],
      senha: ['', [Validators.required, Validators.minLength(8)]],
      confirmarSenha: ['', [Validators.required, Validators.minLength(8)]],
    });
  }

  campoInvalido(campo: string): boolean {
    const control = this.cadastroAdminForm.get(campo);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  senhasNaoCoincidem(): boolean {
    const senha = this.cadastroAdminForm.get('senha')?.value ?? '';
    const confirmar = this.cadastroAdminForm.get('confirmarSenha')?.value ?? '';
    const confirmarControl = this.cadastroAdminForm.get('confirmarSenha');
    const tocadoOuSujo = !!(confirmarControl && (confirmarControl.dirty || confirmarControl.touched));
    return tocadoOuSujo && senha !== confirmar;
  }

  voltarParaPaciente() {
    this.router.navigate(['/login']);
  }

  irParaLoginAdmin() {
    this.router.navigate(['/admin/login']);
  }

  private async exibirToast(mensagem: string, cor: 'success' | 'danger' = 'success') {
    const toast = await this.toastController.create({
      message: mensagem,
      duration: 3000,
      color: cor,
      position: 'bottom',
    });
    await toast.present();
  }

  async cadastrar() {
    if (this.enviando) {
      return;
    }

    if (this.cadastroAdminForm.invalid) {
      this.cadastroAdminForm.markAllAsTouched();
      await this.exibirToast('Preencha todos os campos obrigatórios corretamente.', 'danger');
      return;
    }

    if (this.senhasNaoCoincidem()) {
      await this.exibirToast('As senhas não coincidem.', 'danger');
      return;
    }

    const { nome, email, instituicao, senha } = this.cadastroAdminForm.value;

    const payload = {
      nome: (nome ?? '').trim(),
      email: (email ?? '').trim(),
      instituicao,
      senha,
    };

    this.enviando = true;
    this.adminService.cadastrar(payload).subscribe({
      next: async () => {
        this.enviando = false;
        await this.exibirToast('Administrador cadastrado com sucesso!', 'success');
        this.router.navigate(['/admin/login']);
      },
      error: async (err) => {
        this.enviando = false;
        const msgErro =
          err?.error?.message ||
          (typeof err?.error === 'string' ? err.error : null) ||
          'Não foi possível concluir o cadastro.';
        await this.exibirToast(msgErro, 'danger');
      },
    });
  }
}