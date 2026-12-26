package ec;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Profile;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@SpringBootApplication
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    @Bean
    BCryptPasswordEncoder encoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    @Profile("local")
    CommandLineRunner provision(JdbcTemplate db, BCryptPasswordEncoder encoder,
                                @Value("${LOCAL_PASSWORD}") String password) {
        return args -> {
            if (password.length() < 12 || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
                throw new IllegalArgumentException("LOCAL_PASSWORD must be at least 12 characters and at most 72 bytes");
            if (db.queryForObject("SELECT COUNT(*) FROM users WHERE login='cs'", Integer.class) == 0) {
                db.update("INSERT INTO users(login,password_hash) VALUES ('cs',?)", encoder.encode(password));
                db.update("""
                    INSERT INTO user_roles SELECT u.id,r.id FROM users u CROSS JOIN roles r
                    WHERE u.login='cs' AND r.code='CS'
                    """);
            }
        };
    }
}
