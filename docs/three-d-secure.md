# 3-D Secure on member payments

Day passes, service payments and membership checkout ask Stripe to let the bank request authentication when the payment needs it (`request_three_d_secure: automatic`). The card form returns to the same page if the bank uses a redirect, and it treats the payment as finished only when Stripe reports `succeeded`.

A service booking is marked paid by the webhook after that success, not by the payment screen.

The Stripe test cards that require authentication were not used. There are no Stripe test keys in this environment, and there is no preview. That check stays for plan step V2.
