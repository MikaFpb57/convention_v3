import { CommonModule } from '@angular/common';
import {
  Component,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges
} from '@angular/core';
import { SafeResourceUrl, DomSanitizer } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { ConventionData } from '../../models/convention.interface';
import { ConventionService } from '../../services/convention';

@Component({
  selector: 'comp-pdf-result',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div aria-live="polite">
      <p *ngIf="isLoading">Génération de l’aperçu PDF…</p>
      <p *ngIf="errorMessage" role="alert">{{ errorMessage }}</p>
      <iframe
        *ngIf="previewUrl"
        [src]="previewUrl"
        title="Aperçu de la convention PDF"
        style="display:block;width:100%;height:75vh;min-height:500px;border:0">
      </iframe>
    </div>
  `
})
export class CompPdfResultComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) conventionData!: ConventionData;

  isLoading = false;
  errorMessage = '';
  previewUrl: SafeResourceUrl | null = null;

  private previewRequest?: Subscription;
  private objectUrl?: string;

  constructor(
    private readonly conventionApi: ConventionService,
    private readonly sanitizer: DomSanitizer
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['conventionData']) return;

    this.previewRequest?.unsubscribe();
    this.releasePreviewUrl();
    this.previewUrl = null;
    this.errorMessage = '';

    const siret = this.conventionData?.compte?.siret;
    if (!siret) {
      this.errorMessage = 'Le SIRET est nécessaire pour générer l’aperçu.';
      return;
    }

    this.isLoading = true;
    this.previewRequest = this.conventionApi
      .generateConventionPdfPreview(siret, this.conventionData)
      .subscribe({
        next: (pdf) => {
          this.isLoading = false;
          if (!pdf.size) {
            this.errorMessage = 'Le serveur a retourné un PDF vide.';
            return;
          }
          this.objectUrl = URL.createObjectURL(pdf);
          this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
        },
        error: (error: { status?: number }) => {
          this.isLoading = false;
          this.errorMessage = error.status
            ? `Impossible de générer l’aperçu PDF (erreur ${error.status}).`
            : 'Impossible de générer l’aperçu PDF.';
        }
      });
  }

  ngOnDestroy(): void {
    this.previewRequest?.unsubscribe();
    this.releasePreviewUrl();
  }

  private releasePreviewUrl(): void {
    if (!this.objectUrl) return;
    URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = undefined;
  }
}
