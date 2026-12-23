import Section from '../Section';
import Container from '../Container';
import Card from '../Card';
import { InfoBox } from '../InfoBox';
import Logo from '../Logo';
import { supabaseConfigMessage } from '../../../lib/supabaseConfig';

interface ConfigErrorProps {
  missing: string[];
}

const ConfigError = ({ missing }: ConfigErrorProps) => {
  const message = supabaseConfigMessage(missing);

  return (
    <Section spacing="generous" background="default">
      <Container size="contentNarrow" as="main">
        <Card variant="raised" padding="spacious">
          <Logo />
          <h1>This site is not configured yet</h1>
          <p>
            The app cannot start because a required Supabase setting is missing.
            You are seeing this message instead of a blank page.
          </p>
          <InfoBox title="What to do" variant="accent">
            <p>{message}</p>
          </InfoBox>
        </Card>
      </Container>
    </Section>
  );
};

export default ConfigError;
