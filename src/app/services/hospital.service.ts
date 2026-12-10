import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface HospitalDTO {
  id?: number;
  nome: string;
  endereco: string;
  telefone: string;
  email?: string;
  ativo?: boolean;
  especialidades?: string[];
}

@Injectable({
  providedIn: 'root',
})
export class HospitalService {
  private readonly baseUrl = `${environment.apiUrl}/hospital`;

  constructor(private http: HttpClient) {}

  listar(): Observable<HospitalDTO[]> {
    return this.http.get<HospitalDTO[]>(this.baseUrl, { withCredentials: true });
  }

  listarAtivos(): Observable<HospitalDTO[]> {
    return this.http.get<HospitalDTO[]>(`${this.baseUrl}/ativos`, { withCredentials: true });
  }

  criar(dto: HospitalDTO): Observable<HospitalDTO> {
    return this.http.post<HospitalDTO>(this.baseUrl, dto, { withCredentials: true });
  }

  atualizar(id: number, dto: HospitalDTO): Observable<HospitalDTO> {
    return this.http.put<HospitalDTO>(`${this.baseUrl}/${id}`, dto, { withCredentials: true });
  }

  desativar(id: number): Observable<HospitalDTO> {
    return this.http.patch<HospitalDTO>(`${this.baseUrl}/desativar/${id}`, {}, { withCredentials: true });
  }
}