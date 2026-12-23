import type { SignInsState } from '../../../shared/protocol';
import type { Slice } from '../store';

declare module '../store' {
  interface Store {
    /** Your own Claude and GitHub sign-ins; only accounts have them. */
    signins: SignInsState | null;
  }
  interface Topics {
    signins: true;
  }
}

export const signins: Slice = {
  init(s) {
    s.signins = null;
  },
  on: {
    signins(s, m) {
      const was = s.signins?.github;
      const now = m.state?.github;
      s.signins = m.state;
      // Another GitHub sign-in sees other repositories: the elevator asks again.
      if (now?.status === 'ok' && (now.who !== was?.who || now.how !== was?.how)) s.repos = { ...s.repos, at: 0, loading: false, error: undefined };
      return ['signins'];
    },
  },
};
