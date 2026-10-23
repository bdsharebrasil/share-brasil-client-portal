1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
21
22
23
24
25
26
27
28
29
30
31
32
33
34
35
36
37
38
39
40
41
42
43
44
45
46
47
48
49
50
51
52
53
54
55
56
57
58
59
60
61
62
63
64
65
66
67
68
69
70
71
72
73
74
75
76
77
78
79
80
81
82
83
84
85
86
87
88
89
90
91
92
93
94
95
96
import { createFileRoute } from "@tanstack/react-router";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plane,
  Plus,
  Users,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Empty,
  PageHeader,
  Skeleton,
  StatusBadge,
  Tabs,
} from "@/components/portal/ui";
import {
  SearchableCombobox,
  type ComboboxItem,
} from "@/components/ui/searchable-combobox";
import { api, mensagemErro } from "@/lib/api";
import { data, hora, horaBrasilia, horas } from "@/lib/format";
import { useDiario, useDisponibilidade, useSolicitacoes } from "@/lib/queries";

type Tab = "agendar" | "historico" | "diario" | "emprestimos" | "simulador";

export const Route = createFileRoute("/_portal/agendamento")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => {
    const t = s["tab"];
    return {
      tab:
        t === "historico" ||
        t === "diario" ||
        t === "emprestimos" ||
        t === "agendar" ||
        t === "simulador"
          ? t
          : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Agendamento de voo · Portal Cliente Share Brasil" },
      {
        name: "description",
        content:
          "Agende voos da sua aeronave, acompanhe solicitações e consulte o diário de bordo.",
      },
      {
        property: "og:title",
        content: "Agendamento de voo · Portal Cliente Share Brasil",
      },
      {
        property: "og:description",
        content:
          "Agende voos da sua aeronave, acompanhe solicitações e consulte o diário de bordo.",
      },
    ],
  }),
  component: Agendamento,
});

function Agendamento() {
  const { tab = "agendar" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="animate-rise">
      {tab !== "simulador" && (
        <PageHeader
          eyebrow="Operações"
          title="Agendamento de voo"
          description="Solicite um voo, acompanhe o status e consulte seu diário de bordo."
        />
      )}
      <div
        className={`px-4 sm:px-8 ${tab === "simulador" ? "pt-5 sm:pt-7" : ""}`}
