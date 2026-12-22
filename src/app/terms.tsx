import { Card, Screen, T } from '@/components/ui';
import { usePreferences } from '@/lib/preferences';
import { terms } from '@/lib/terms';

export default function TermsScreen() {
  const { language } = usePreferences();
  return (
    <Screen>
      {terms(language).map(({ title, text }) => (
        <Card key={title} title={title}>
          <T>{text}</T>
        </Card>
      ))}
    </Screen>
  );
}
