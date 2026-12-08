import {
  ChangeDetectionStrategy,
  Component,
  inject
} from '@angular/core';
import {
  toSignal
} from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

import {
  ProfileRepositoryService
} from '../../core/data-access/profile-repository.service';
import {
  EmailActions
} from '../../shared/components/email-actions/email-actions';
import {
  PrivacyActions
} from '../../shared/components/privacy-actions/privacy-actions';

@Component({
  selector: 'app-footer',
  imports: [
    EmailActions,
    PrivacyActions
  ],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Footer {
  private readonly profileRepository =
    inject(ProfileRepositoryService);

  protected readonly email = toSignal(
    this.profileRepository.state$.pipe(
      map(state => state.profile?.email ?? null)
    ),
    {
      initialValue: null
    }
  );
}
