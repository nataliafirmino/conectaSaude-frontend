import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AdminCadastroPayload {
  nome: string;
  email: string;
  senha: string;
  instituicao?: string;
}

export interface AdminResponse {
  id: number;
  nome: string;
  email: string;
  perfil: string;
  instituicao?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private readonly baseUrl = `${environment.apiUrl}/admin`;

  constructor(private http: HttpClient) {}

  cadastrar(dados: AdminCadastroPayload): Observable<AdminResponse> {
    return this.http.post<AdminResponse>(this.baseUrl, dados);
  }
}