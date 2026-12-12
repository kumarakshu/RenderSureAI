import Stripe from "stripe";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";

export function assertSafeStripeEnvironment() {
  StripeConfigurationService.assertNoLiveStripeKeys(process.env);
}

export function getStripeServerClient(): Stripe {
  return StripeConfigurationService.createStripeClient(process.env);
}
