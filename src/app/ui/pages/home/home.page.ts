import { Component } from '@angular/core';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, TranslocoDirective],
})
export class HomePage {}
