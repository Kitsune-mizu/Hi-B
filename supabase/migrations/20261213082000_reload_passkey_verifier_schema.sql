-- Make the new server-only device passkey verifier immediately available to PostgREST RPC clients.
notify pgrst, 'reload schema';