// PROTOTYPE, throwaway: A. The control: the structure picked in issue #458, in today's shared design
// values with the Ostensibly logo. Nothing new is drawn here.
import { HomeJ } from '../../../structure-prototype/Homes';
import { OneList } from '../../../structure-prototype/VariantC';

export default function Control() {
  return (
    <div className="min-h-dvh bg-bg pb-14 text-textPrimary min-[900px]:pb-0">
      <OneList home={HomeJ} />
      <footer className="mx-auto max-w-6xl px-screenPadding py-lg text-sm text-textSecondary underline">
        Privacy policy
      </footer>
    </div>
  );
}
