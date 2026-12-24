import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import { toast } from "sonner";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { loginErrorMessage } from "./const";
import { ThemeProvider } from "./contexts/ThemeContext";
import NotFound from "./pages/NotFound";
import Home from "./pages/Home";
import Submit from "./pages/Submit";
import BusinessDetail from "./pages/BusinessDetail";
import Admin from "./pages/Admin";

function Router() {
  return <Switch>
    <Route path="/" component={Home} />
    <Route path="/submit" component={Submit} />
    <Route path="/business/:slug" component={BusinessDetail} />
    <Route path="/admin" component={Admin} />
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch>;
}

export default function App() {
  useEffect(() => { const message = loginErrorMessage(); if (message) toast.error(message); }, []);
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
