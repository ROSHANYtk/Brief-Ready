import { Link } from "@tanstack/react-router";
import SpecularButton from "@/components/ui/SpecularButton";
import "./NotFound.css";

export function NotFound({ children }) {
  return (
    <div className="not-found-container">
      <div className="not-found-content">
        {/* Animated 4-block logo */}
        <div className="animated-logo">
          <div className="logo-block block-tl"></div>
          <div className="logo-block block-tr"></div>
          <div className="logo-block block-bl"></div>
          <div className="logo-block block-br"></div>
        </div>

        <h1 className="not-found-title">404</h1>
        <p className="not-found-message">
          {children ?? "The page you are looking for does not exist."}
        </p>

        <div className="not-found-actions">
          <SpecularButton
            size="lg"
            radius={24}
            tint="#ff6b35"
            tintOpacity={0.08}
            textColor="#ffffff"
            lineColor="#ff9166"
            baseColor="#d94d1a"
            intensity={1.2}
            idleIntensity={0.4}
            onClick={() => window.history.back()}
          >
            Go back
          </SpecularButton>
          <Link to="/">
            <SpecularButton
              size="lg"
              radius={24}
              tint="#ff6b35"
              tintOpacity={0.08}
              textColor="#ffffff"
              lineColor="#ff9166"
              baseColor="#d94d1a"
              intensity={1.2}
              idleIntensity={0.4}
            >
              Return Home
            </SpecularButton>
          </Link>
        </div>
      </div>
    </div>
  );
}
