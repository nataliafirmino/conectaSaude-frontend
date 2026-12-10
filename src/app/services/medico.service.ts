import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface MedicoDTO {
  id?: number;
  nome: string;
  crm: string;
  especialidade: string;
  ativo?: boolean;
  idHospital: number;
  hospitaisIds?: number[];
}

export interface HospitalDTO {
  id: number;
  nome: string;
  endereco: string;
  telefone: string;
  ativo: boolean;
  especialidades?: string[] | string;
}

@Injectable({
  providedIn: 'root',
})
export class MedicoService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  listarMedicos(): Observable<MedicoDTO[]> {
    return this.http.get<MedicoDTO[]>(`${this.apiUrl}/medico`, {
      withCredentials: true,
    });
  }

  criarMedico(dados: MedicoDTO): Observable<MedicoDTO> {
    return this.http.post<MedicoDTO>(`${this.apiUrl}/medico`, dados, {
      withCredentials: true,
    });
  }

  atualizarMedico(id: number, dados: MedicoDTO): Observable<MedicoDTO> {
    return this.http.put<MedicoDTO>(`${this.apiUrl}/medico/${id}`, dados, {
      withCredentials: true,
    });
  }

  desativarMedico(id: number): Observable<MedicoDTO> {
    return this.http.patch<MedicoDTO>(`${this.apiUrl}/medico/desativar/${id}`, {}, {
      withCredentials: true,
    });
  }

  listarHospitais(): Observable<HospitalDTO[]> {
    return this.http.get<HospitalDTO[]>(`${this.apiUrl}/hospital`, {
      withCredentials: true,
    });
  }
}