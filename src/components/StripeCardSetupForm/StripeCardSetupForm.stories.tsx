import type { Meta, StoryObj } from '@storybook/react-vite';
import { Elements } from '@stripe/react-stripe-js';
import StripeCardSetupForm, { SetupForm } from './StripeCardSetupForm';
import { stripePromise } from '../../lib/stripe';
import { withProviders } from '../../../.storybook/decorators';

// NOTE: Default requests a Stripe setup intent on mount. With no server in
// Storybook it shows the error state. Card Step shows the form itself.
const meta = {
  title: 'Modals/StripeCardSetupForm',
  component: StripeCardSetupForm,
  decorators: [withProviders],
  args: { userId: 'user-1', gymId: 'gym-1', onSuccess: () => {}, onError: () => {} },
} satisfies Meta<typeof StripeCardSetupForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const CardStep: Story = {
  render: (args) => (
    <Elements stripe={stripePromise}>
      <SetupForm
        userId={args.userId}
        clientSecret="seti_mock_secret_mock"
        onSuccess={args.onSuccess}
        onError={args.onError}
      />
    </Elements>
  ),
};
