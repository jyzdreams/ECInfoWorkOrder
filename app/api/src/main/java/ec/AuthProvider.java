package ec;

public interface AuthProvider {
    // Resolve a verified, single-use DingTalk code to an existing local user.
    long authenticate(String authCode);
}
