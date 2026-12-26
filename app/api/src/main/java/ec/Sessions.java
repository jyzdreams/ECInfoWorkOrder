package ec;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1/auth")
class Sessions {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder encoder;
    private final Optional<AuthProvider> dingTalk;

    Sessions(JdbcTemplate db, BCryptPasswordEncoder encoder, Optional<AuthProvider> dingTalk) {
        this.db = db;
        this.encoder = encoder;
        this.dingTalk = dingTalk;
    }

    record Credentials(@NotBlank @Size(max=80) String login, @NotBlank @Size(max=72) String password) {}
    record Code(@NotBlank String authCode) {}

    @PostMapping(value="/login", consumes="application/json")
    void login(@Valid @RequestBody Credentials input, HttpServletRequest request) {
        var users = db.queryForList("SELECT id,password_hash FROM users WHERE login=?", input.login());
        if (users.isEmpty() || input.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72
                || !encoder.matches(input.password(), (String) users.getFirst().get("password_hash")))
            throw new ResponseStatusException(UNAUTHORIZED);
        start(request, (Long) users.getFirst().get("id"));
    }

    @PostMapping(value="/dingtalk", consumes="application/json")
    void ding(@Valid @RequestBody Code input, HttpServletRequest request) {
        start(request, dingTalk.orElseThrow(() -> new ResponseStatusException(NOT_IMPLEMENTED))
                .authenticate(input.authCode()));
    }

    private void start(HttpServletRequest request, long id) {
        var previous = request.getSession(false);
        if (previous != null) previous.invalidate();
        request.getSession().setAttribute("uid", id);
    }

    @PostMapping(value="/logout", headers="X-EC-Request=1")
    void logout(HttpSession session) {
        session.invalidate();
    }
}
