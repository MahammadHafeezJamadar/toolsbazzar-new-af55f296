import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import type { MouseEventHandler } from "react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const returnHome: MouseEventHandler<HTMLButtonElement> = () => navigate("/");

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname ?? "/");
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted pb-[calc(6rem_+_env(safe-area-inset-bottom,0px))] md:pb-0">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        <Button variant="link" onClick={returnHome}>
          Return to Home
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
