"use client"

import { useState, Fragment } from "react"
import { Plus, Phone, Mail, Search, Pencil, Users, Trash2, MapPin } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { createClientAction, updateClientAction, createClientContactAction, deleteClientContactAction } from "@/actions/clients"
import { isValidRut, formatRut } from "@/lib/rut"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

// ── Schemas ──────────────────────────────────────────────────────────────────

const clientSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres"),
  rut: z.string()
    .optional()
    .refine((val) => !val || val.trim() === '' || isValidRut(val), {
      message: 'RUT inválido. Verifica el dígito verificador (ej: 76.123.456-7).'
    }),
  giro: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().min(1).email("Email inválido").optional().or(z.literal('')),
  address: z.string().optional(),
  commune: z.string().optional(),
  city: z.string().optional(),
  isCompany: z.boolean().default(true),
  notes: z.string().optional(),
})

const contactSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres"),
  role: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().min(1).email("Email inválido").optional().or(z.literal('')),
  site: z.string().optional(),
  isDefault: z.boolean().default(false),
})

type ClientFormValues = z.infer<typeof clientSchema>
type ContactFormValues = z.infer<typeof contactSchema>

// ── Types ─────────────────────────────────────────────────────────────────────

interface DBContact {
  id: string
  name: string
  role: string | null
  phone: string | null
  email: string | null
  site: string | null
  isDefault: boolean
}

interface DBClient {
  id: string
  name: string
  rut: string | null
  giro: string | null
  phone: string | null
  email: string | null
  address: string | null
  commune: string | null
  city: string | null
  notes: string | null
  isCompany: boolean
  createdAt: Date
  contacts: DBContact[]
  _count: { transactions: number }
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ClientClient({ clients }: { clients: DBClient[] }) {
  const router = useRouter()
  const [search, setSearch] = useState("")

  // Dialog states
  const [clientDialog, setClientDialog] = useState<{ open: boolean; editing: DBClient | null }>({ open: false, editing: null })
  const [contactDialog, setContactDialog] = useState<{ open: boolean; clientId: string; clientName: string } | null>(null)
  const [expandedClient, setExpandedClient] = useState<string | null>(null)

  // ── Client form ──────────────────────────────────────────────────────────

  const clientForm = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema) as any,
    defaultValues: { name: "", rut: "", giro: "", phone: "", email: "", address: "", commune: "", city: "", isCompany: true, notes: "" }
  })

  function openCreateClient() {
    clientForm.reset({ name: "", rut: "", giro: "", phone: "", email: "", address: "", commune: "", city: "", isCompany: true, notes: "" })
    setClientDialog({ open: true, editing: null })
  }

  function openEditClient(client: DBClient) {
    clientForm.reset({
      name: client.name,
      rut: client.rut || "",
      giro: client.giro || "",
      phone: client.phone || "",
      email: client.email || "",
      address: client.address || "",
      commune: client.commune || "",
      city: client.city || "",
      isCompany: client.isCompany,
      notes: client.notes || "",
    })
    setClientDialog({ open: true, editing: client })
  }

  async function onClientSubmit(data: ClientFormValues) {
    const payload = {
      name: data.name,
      rut: data.rut || undefined,
      giro: data.giro || undefined,
      phone: data.phone || undefined,
      email: data.email || undefined,
      address: data.address || undefined,
      commune: data.commune || undefined,
      city: data.city || undefined,
      isCompany: data.isCompany,
      notes: data.notes || undefined,
    }

    const res = clientDialog.editing
      ? await updateClientAction(clientDialog.editing.id, payload)
      : await createClientAction(payload)

    if (res.success) {
      toast.success(clientDialog.editing ? "Cliente actualizado." : `Cliente ${data.name} registrado.`)
      setClientDialog({ open: false, editing: null })
      router.refresh()
    } else {
      toast.error(res.error || "No se pudo guardar el cliente")
    }
  }

  // ── Contact form ─────────────────────────────────────────────────────────

  const contactForm = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema) as any,
    defaultValues: { name: "", role: "", phone: "", email: "", site: "", isDefault: false }
  })

  function openAddContact(clientId: string, clientName: string) {
    contactForm.reset({ name: "", role: "", phone: "", email: "", site: "", isDefault: false })
    setContactDialog({ open: true, clientId, clientName })
  }

  async function onContactSubmit(data: ContactFormValues) {
    if (!contactDialog) return
    const res = await createClientContactAction({
      clientId: contactDialog.clientId,
      name: data.name,
      role: data.role || undefined,
      phone: data.phone || undefined,
      email: data.email || undefined,
      site: data.site || undefined,
      isDefault: data.isDefault,
    })
    if (res.success) {
      toast.success("Contacto agregado.")
      setContactDialog(null)
      router.refresh()
    } else {
      toast.error(res.error || "Error al agregar contacto")
    }
  }

  async function handleDeleteContact(id: string) {
    if (!confirm("¿Eliminar este contacto?")) return
    const res = await deleteClientContactAction(id)
    if (res.success) {
      toast.success("Contacto eliminado.")
      router.refresh()
    } else {
      toast.error(res.error || "Error al eliminar contacto")
    }
  }

  // ── Filter ───────────────────────────────────────────────────────────────

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    (c.rut && c.rut.toLowerCase().includes(search.toLowerCase())) ||
    (c.contacts.some(ct => ct.name.toLowerCase().includes(search.toLowerCase())))
  )

  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="flex flex-col md:flex-row md:items-center justify-between pb-6 gap-4 border-b bg-secondary/10">
        <div>
          <CardTitle className="text-xl">Base de Datos de Clientes</CardTitle>
          <CardDescription>Directorio de cuentas corporativas. Cada cliente puede tener múltiples contactos por sitio u operación.</CardDescription>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar cliente, RUT, contacto..."
              className="pl-9 bg-white"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={openCreateClient}>
            <Plus className="mr-2 h-4 w-4" /> Nuevo
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 font-semibold">Cliente / Empresa</th>
                <th className="px-6 py-4 font-semibold">Giro</th>
                <th className="px-6 py-4 font-semibold">Comunicación</th>
                <th className="px-6 py-4 font-semibold">Contactos</th>
                <th className="px-6 py-4 font-semibold text-center">Trx.</th>
                <th className="px-6 py-4 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    No se encontraron clientes. Ingresa uno para comenzar.
                  </td>
                </tr>
              ) : (
                filtered.map((client) => (
                  <Fragment key={client.id}>
                    <tr className="hover:bg-muted/30 transition-colors">
                      {/* Empresa */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 flex-shrink-0 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                            {client.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground text-sm">{client.name}</span>
                            <span className="text-xs text-muted-foreground">{client.rut || "Sin RUT"}</span>
                            {(client.commune || client.city) && (
                              <span className="text-xs text-muted-foreground flex items-center gap-0.5 mt-0.5">
                                <MapPin className="h-3 w-3" />
                                {[client.commune, client.city].filter(Boolean).join(", ")}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      {/* Giro */}
                      <td className="px-6 py-4">
                        <span className="text-xs text-muted-foreground">{client.giro || "-"}</span>
                      </td>
                      {/* Comunicación */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 text-xs">
                          {client.phone && <span className="flex items-center text-muted-foreground"><Phone className="h-3 w-3 mr-1" />{client.phone}</span>}
                          {client.email && <span className="flex items-center text-muted-foreground"><Mail className="h-3 w-3 mr-1" />{client.email}</span>}
                          {!client.phone && !client.email && <span className="text-muted-foreground/50">-</span>}
                        </div>
                      </td>
                      {/* Contactos */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setExpandedClient(expandedClient === client.id ? null : client.id)}
                            className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                          >
                            <Users className="h-3.5 w-3.5" />
                            {client.contacts.length} contacto{client.contacts.length !== 1 ? "s" : ""}
                          </button>
                          <button
                            onClick={() => openAddContact(client.id, client.name)}
                            className="text-xs text-muted-foreground hover:text-primary transition-colors"
                            title="Agregar contacto"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      {/* Trx */}
                      <td className="px-6 py-4 text-center">
                        <Badge variant="outline" className="text-xs">
                          {client._count.transactions}
                        </Badge>
                      </td>
                      {/* Acciones */}
                      <td className="px-6 py-4">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => openEditClient(client)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>

                    {/* Fila expandida de contactos */}
                    {expandedClient === client.id && (
                      <tr key={`${client.id}-contacts`}>
                        <td colSpan={6} className="px-6 py-0">
                          <div className="bg-slate-50 border border-slate-200 rounded-lg my-2 p-4">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                              Contactos de {client.name}
                            </p>
                            {client.contacts.length === 0 ? (
                              <p className="text-xs text-muted-foreground italic">Sin contactos registrados.</p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                {client.contacts.map(ct => (
                                  <div key={ct.id} className="bg-white rounded-md border border-slate-200 p-3 flex items-start justify-between gap-2">
                                    <div className="flex flex-col gap-0.5">
                                      <div className="flex items-center gap-2">
                                        <span className="font-medium text-sm">{ct.name}</span>
                                        {ct.isDefault && <Badge variant="outline" className="text-xs py-0 px-1.5 text-emerald-700 border-emerald-200">Principal</Badge>}
                                      </div>
                                      {ct.role && <span className="text-xs text-muted-foreground">{ct.role}</span>}
                                      {ct.site && <span className="text-xs text-primary/70">{ct.site}</span>}
                                      <div className="flex gap-3 mt-1">
                                        {ct.phone && <span className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />{ct.phone}</span>}
                                        {ct.email && <span className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" />{ct.email}</span>}
                                      </div>
                                    </div>
                                    <button onClick={() => handleDeleteContact(ct.id)} className="text-muted-foreground hover:text-red-600 transition-colors mt-0.5">
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <button
                              onClick={() => openAddContact(client.id, client.name)}
                              className="mt-3 text-xs text-primary hover:underline flex items-center gap-1"
                            >
                              <Plus className="h-3 w-3" /> Agregar contacto
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>

      {/* ── Dialog Cliente (crear/editar) ── */}
      <Dialog open={clientDialog.open} onOpenChange={(open) => setClientDialog({ open, editing: clientDialog.editing })}>
        <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{clientDialog.editing ? "Editar Cliente" : "Registrar Cliente"}</DialogTitle>
            <DialogDescription>
              {clientDialog.editing ? "Actualiza los datos del cliente." : "Ingresa los datos del cliente. Los campos de giro, commune y dirección son necesarios para emitir DTE."}
            </DialogDescription>
          </DialogHeader>

          <Form {...clientForm}>
            <form onSubmit={clientForm.handleSubmit(onClientSubmit)} className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={clientForm.control} name="isCompany" render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Tipo</FormLabel>
                    <Select value={field.value ? "empresa" : "persona"} onValueChange={(v) => field.onChange(v === "empresa")}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="empresa">Empresa / SpA / Ltda.</SelectItem>
                        <SelectItem value="persona">Persona Natural</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={clientForm.control} name="name" render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Razón Social / Nombre *</FormLabel>
                    <FormControl><Input placeholder="Newrest Chile SpA..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={clientForm.control} name="rut" render={({ field }) => (
                  <FormItem>
                    <FormLabel>RUT</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="76.000.000-K"
                        {...field}
                        onBlur={(e) => {
                          const formatted = formatRut(e.target.value)
                          field.onChange(formatted)
                          field.onBlur()
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={clientForm.control} name="giro" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Giro / Actividad <span className="text-amber-600 text-xs">(DTE)</span></FormLabel>
                    <FormControl><Input placeholder="Servicios de Alimentación..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField control={clientForm.control} name="phone" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Teléfono empresa</FormLabel>
                    <FormControl><Input placeholder="+56 2..." {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={clientForm.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-mail empresa (DTE)</FormLabel>
                    <FormControl><Input placeholder="dte@empresa.cl" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField control={clientForm.control} name="address" render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Dirección <span className="text-amber-600 text-xs">(DTE)</span></FormLabel>
                    <FormControl><Input placeholder="Av. Colón 123..." {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={clientForm.control} name="commune" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Comuna <span className="text-amber-600 text-xs">(DTE)</span></FormLabel>
                    <FormControl><Input placeholder="Iquique" {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={clientForm.control} name="city" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ciudad</FormLabel>
                    <FormControl><Input placeholder="Iquique" {...field} /></FormControl>
                  </FormItem>
                )} />
              </div>

              <FormField control={clientForm.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas CRM</FormLabel>
                  <FormControl><Input placeholder="Contrato vigente, licitación pendiente..." {...field} /></FormControl>
                </FormItem>
              )} />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setClientDialog({ open: false, editing: null })}>Cancelar</Button>
                <Button type="submit" disabled={clientForm.formState.isSubmitting} className="bg-primary hover:bg-primary/90">
                  {clientForm.formState.isSubmitting ? "Guardando..." : clientDialog.editing ? "Actualizar" : "Crear Cliente"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* ── Dialog Contacto ── */}
      <Dialog open={!!contactDialog?.open} onOpenChange={(open) => !open && setContactDialog(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Agregar Contacto</DialogTitle>
            <DialogDescription>
              Nuevo contacto para <span className="font-semibold">{contactDialog?.clientName}</span>.
              Puede ser de un sitio u operación distinta.
            </DialogDescription>
          </DialogHeader>

          <Form {...contactForm}>
            <form onSubmit={contactForm.handleSubmit(onContactSubmit)} className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={contactForm.control} name="name" render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Nombre *</FormLabel>
                    <FormControl><Input placeholder="Carlos Pérez..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={contactForm.control} name="role" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cargo / Rol</FormLabel>
                    <FormControl><Input placeholder="Jefe de Mantención" {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={contactForm.control} name="site" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sitio / Operación</FormLabel>
                    <FormControl><Input placeholder="Hotel Vitage Iquique" {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={contactForm.control} name="phone" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Teléfono</FormLabel>
                    <FormControl><Input placeholder="+56 9..." {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={contactForm.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-mail</FormLabel>
                    <FormControl><Input placeholder="carlos@empresa.cl" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={contactForm.control} name="isDefault" render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <input type="checkbox" checked={field.value} onChange={e => field.onChange(e.target.checked)} className="h-4 w-4 rounded border-border" />
                  </FormControl>
                  <FormLabel className="!mt-0 cursor-pointer">Marcar como contacto principal</FormLabel>
                </FormItem>
              )} />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setContactDialog(null)}>Cancelar</Button>
                <Button type="submit" disabled={contactForm.formState.isSubmitting} className="bg-primary hover:bg-primary/90">
                  {contactForm.formState.isSubmitting ? "Guardando..." : "Agregar Contacto"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
