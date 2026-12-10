import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HospitaisPage } from './hospitais.page';

describe('HospitaisPage', () => {
  let component: HospitaisPage;
  let fixture: ComponentFixture<HospitaisPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(HospitaisPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
