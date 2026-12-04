import { RemoteWorkspace } from '@/components/remote-access/RemoteWorkspace';
import { androidCompanionRelease } from '@/lib/remote-access/android-release';
import '../../quan-tri/console.css';

export default function RemotePhonePage() {
  return <RemoteWorkspace phone androidRelease={androidCompanionRelease()?.platform} />;
}
