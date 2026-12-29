# Model description

## Model overview

This is a Susceptible-Exposed-Infectious-Removed (SEIR) compartmental ordinary differential equations (ODE) model, modified to account for public health interventions including medical countermeasures (vaccination and antivirals) and changes in social contact.

In a compartmental ODE model, individuals move through discrete disease states, with the time spent by individuals in each state exponentially distributed across individuals.
Individuals are assumed to have a constant infectiousness while in the Infectious state.
This assumption is conceptually equivalent to a person having, while infectious, a fixed probability of transmitting the virus during each contact with a susceptible person.
Individuals are not infectious at all while in the Susceptible, Exposed, and Removed states.
Removed individuals cannot be re-infected.

Individuals belong to one of two age groups, adults or children.

Geography and social groups (beyond age groups) are not considered in this model.

### Health outcomes

Some infections are "symptomatic," where the symptomatic severity is sufficient to qualify the infection as a case and qualify the infected person for antiviral treatment.
Symptomatic infections are assumed equally infectious as asymptomatic infections.

Hospitalization and death are included in the model, but only as counting functions.
Upon infection, some proportion of people will go on to these outcomes at some later time, depending on model parameters and other interventions.
The model makes the simplifying assumptions that hospitalization and death have no impact on disease dynamics and that all deaths occur among people who were hospitalized.

### Interventions

#### Vaccination

On a certain day, vaccination begins.
Vaccine doses are allocated in proportion to population size (i.e., each child and each adult have the same probability of receiving a dose).
If the vaccine is single-dose, then doses are administered at the maximum daily rate until they are exhausted.
If the vaccine is two-dose, then first doses are administered at a constant rate such that, when both first and second doses are being administered, the total administration rate is at the maximum.
Doses are assumed to be optimally pre-allocated: at the time of the first dose, if that person will receive a second dose, a second dose is ensured to be available at the appropriate time.
No doses are wasted.

After vaccine administration, protection is delayed.
If that person is infected during that delay, they never have any protection from vaccination.
If they complete that delay before being infected, they have (partial) protection against infection.
If they are then infected, they have a reduction in the probability that their infection will progress to symptomatic infection.
Protection from vaccination does not wane.

Vaccines are assumed to provide no *additional* protection against hospitalization or death; vaccinated people are less likely to be hospitalized or die because they are less likely to progress to symptomatic infection, but the model assumes that the probability of hospitalization or death given symptomatic infection is the same among vaccinated and unvaccinated individuals.

For a two-dose vaccine, if a person has not been infected before completing the second dose-to-protection delay, then their protection increases from the one-dose protection to the two-dose protection.

#### Antivirals

Antivirals have two effects: they can prevent onward transmission, and they can prevent progression to more severe disease.
In the model, people with symptomatic infections can receive outpatient antivirals, and hospitalized people can receive inpatient antivirals.

Outpatient antivirals prevent transmission with effectiveness $\mathrm{AVE}_I$.
The model applies this reduction to the proportion of infections that are symptomatic that receive and adhere to antivirals.
In the current implementation, there is no delay between onset of infectiousness and onset of the reduction in infectiousness due to antiviral.
Thus, $\mathrm{AVE}_I$ should be selected to account for delays in treatment.
For example, if all individuals received antivirals halfway through their infectious period, then $\mathrm{AVE}_I$ will almost certainly be less than 50%.

Outpatient antivirals prevent progression from symptomatic infection to hospitalization with effectiveness $\mathrm{AVE}_H$.

Outpatient antivirals are not used prophylactically.

Inpatient antivirals prevent progression from hospitalization to death with effectiveness $\mathrm{AVE}_D$.
Outpatient and inpatient antivirals are assumed to have independent effects: a person can receive outpatient antivirals, lowering their risk of hospitalization (and, by extension, death), and also inpatient antivirals, specifically lowering their risk of death.

Inpatient antivirals have no effect on transmission.

#### Changes in social contact

The model assumes that an intervention takes effect on some date, immediately adjusting the contact rate for each pair of age groups (adult-adult, adult-child, child-child).
When the intervention ends, the contact rates immediately return to their pre-intervention values.

Each adjustment is a proportional reduction relative to that pair's contact rate without the intervention.
The adjustments operate on the contact rate between each pair of groups separately.
Reducing one rate does not redistribute contacts to other groups.

## Detailed model description

### States

The key dynamical compartments, where $i$ represents age group, are:

- $\mathrm{SU}_i$: unvaccinated susceptible individuals
- $\mathrm{EU}_i$: exposed (i.e., latently infected) individuals who were not vaccinated or had not completed the dose-to-protection delay at the time of exposure
- $\mathrm{IU}_i$: infectious individuals who were not vaccinated or had not completed the dose-to-protection delay at the time of exposure
- $\mathrm{RU}_i$: removed individuals who were not vaccinated or had not completed the dose-to-protection delay at the time of exposure
- $\mathrm{SV}_i$: susceptible individuals who were vaccinated and have completed their dose-to-protection delay
- $\mathrm{EV}_i$: exposed individuals who were vaccinated and had completed their dose-to-protection delay at the time of exposure
- $\mathrm{IV}_i$: infectious individuals who were vaccinated and had completed their dose-to-protection delay at the time of exposure
- $\mathrm{RV}_i$: removed individuals who were vaccinated and had completed their dose-to-protection delay at the time of exposure
- $\mathrm{S2V}_i$: susceptible individuals who have received 2 vaccine doses and completed their second dose-to-protection delay before exposure
- $\mathrm{E2V}_i$, $\mathrm{I2V}_i$, $\mathrm{R2V}_i$: as above.

There are other compartments that reflect real epidemiological processes but do not affect transmission:

- $Y^\mathrm{cum}$: cumulative number of symptomatic infections
- $H^\mathrm{pre}$: current number of infected individuals who will become hospitalized
- $H^\mathrm{cum}$: cumulative number of hospitalizations (i.e., admissions)
- $D^\mathrm{pre}$: current number of infected individuals who will die
- $D^\mathrm{cum}$: cumulative number of deaths

### Parameters

#### Initialization

- $N$: total population size
- $N_i$: size of each population (so that $N_i/N$ is the proportion of the population in age group $i$).
  The population proportions are fixed at 25% children and 75% adults.
- $J$: number of people initially infected, distributed across exposed and infectious, and assumed distributed proportionally across age groups
- $\mathrm{RU}_\bullet(0)$: number of people initially immune, assumed distributed proportionally across age groups

#### Transmission

- $R_0$: Basic reproduction number.
  The population-wide average effective contact rate $\beta = R_0 / T_I$ (i.e., the number of onward infections a single infectious person would cause per unit time in a fully susceptible population) is a derived quantity.
- $\mathbf{C}$: relative contact rate matrix, in the absence of any changes in social contact.
  The effective contact rate between age groups $i$ and $j$ is $\beta c_{ij}$ (i.e., each person in group $j$ would cause $\beta c_{ij}$ infections in group $i$ per unit time if all members of $i$ were fully susceptible).

The unnormalized relative rates are fixed at ([Litvinova et al. 2025](https://doi.org/10.1101/2025.11.20.25340662)):

- child to child: 5.0
- child to adult: 4.0
- adult to child: 1.0
- adult to adult: 5.0

The matrix is normalized so that the population-wide average effective contact rate is $\beta$ (i.e., so that the dominant eigenvalue of $\mathbf{C}$ is 1).

#### Times & delays

- $T_E$: mean duration of latent period
- $T_I$: mean duration of infectious period
- $T_H^\mathrm{pre}$: mean delay between symptom onset and hospitalization, among those who are hospitalized
- $T_D^\mathrm{pre}$: mean delay between symptom onset and death, among those who die

#### Vaccination

- $\dot{V}_\mathrm{max}$: maximum vaccination rate
- $V_\mathrm{tot}$: total number of vaccines available
- $t_V$: start of (first dose) vaccine administration
- $\Delta t_{V2}$: delay from $t_V$ before beginning administration of second doses
- $p_{V2}$: fraction of all vaccinees who receive 2 doses

#### Vaccine effectiveness

- $\tau_\mathrm{ramp}$: dose-to-protection delay
- $\mathrm{VE}_S$: vaccine effectiveness against infection
- $\mathrm{VE}_P$: vaccine effectiveness against symptomatic illness given infection

When there are two doses, we define the effectiveness of two doses as $\mathrm{VE}_{2S}$ and $\mathrm{VE}_{2P}$.
These are measured with respect to the unvaccinated, not the singly-vaccinated, so we require $\mathrm{VE}_S \leq \mathrm{VE}_{2S}$ and $\mathrm{VE}_P \leq \mathrm{VE}_{2P}$.

Note that:

- Vaccination protects against hospitalization and death via protection against symptomatic infection.
  Vaccination is assumed to provide no *additional* protection against hospitalization and death.
- For purposes of interactivity, VE is assumed equal for all age groups.

#### Antiviral usage

- $A_\mathrm{op}$: proportion of symptomatic but not (yet) hospitalized people who receive antivirals.
  This probability is a combination of seeking care, being diagnosed, getting an antiviral prescribed, and adhering to the regimen.
  ("op" is for "outpatient".)
- $A_\mathrm{ip}$: proportion of hospitalized ("ip" is for "inpatient") people who receive antivirals

#### Antiviral effectiveness

- $\mathrm{AVE}_I$: antiviral effectiveness for onward transmission
- $\mathrm{AVE}_H$: effectiveness for progression to hospitalization given symptomatic infection
- $\mathrm{AVE}_D$: effectiveness for progression to death given hospitalization.

Note that:

- Outpatient and inpatient antivirals are considered sufficiently different that individuals can receive both and they have independent effects.
- All deaths are assumed to occur among hospitalized individuals, so the protection against death given symptomatic infection is the combination of $\mathrm{AVE}_H$ and $\mathrm{AVE}_D$.
- In the model, antivirals are not given before exposure, so $\mathrm{AVE}_S$ is undefined.

#### Health outcomes

- $\mathrm{FS}_i$: fraction symptomatic, i.e., proportion of infections that are symptomatic.
  Symptomatic and asymptomatic cases are assumed otherwise equal (e.g., equally infectious) so that this fraction does not affect transmission (except via interventions that depend on symptoms).
- $\mathrm{SHR}_i$: symptomatic infection-hospitalization ratio, i.e., proportion of symptomatic infections that result in hospitalization.
  (This is not the *case*-hospitalization ratio, which depends on case ascertainment.)
- $\mathrm{HFR}_i$: hospitalization-fatality ratio, i.e., proportion of hospitalizations that end in death.
  All deaths are assumed to occur among hospitalized individuals.

### Model initialization

First, reconcile the total population size $N$, initial infections $J$, and number initially immune $\mathrm{RU}_\bullet(0)$.
The model implementation will, in the case of conflicting user input, prefer immunity to infection.
(E.g., if $\mathrm{RU}_\bullet(0)/N$ is set to 100%, then there will be zero incident infections at all times.)

Second, split the initial infections $J$ across $\mathrm{EU}_\bullet(0)$ and $\mathrm{IU}_\bullet(0)$ according to the average incubation and infectious period durations:

$$
  \begin{gather*}
    J = \mathrm{EU}_\bullet(0) + \mathrm{IU}_\bullet(0) \\
    \frac{\mathrm{EU}_\bullet(0)}{\mathrm{IU}_\bullet(0)} = \frac{T_E}{T_I} \\
    \implies \mathrm{EU}_\bullet(0) = J \frac{T_E}{T_E + T_I}
  \end{gather*}
$$

Then, split across age groups: $\mathrm{EU}_i(0) = \mathrm{EU}_\bullet(0) \times (N_i / N)$, and similarly for the $\mathrm{IU}_i(0)$ and $\mathrm{RU}_i(0)$.

Finally, $\mathrm{SU}_i(0) = N_i - [\mathrm{EU}_i(0) + \mathrm{IU}_i(0) + \mathrm{RU}_i(0)]$.

All vaccinated compartments are initialized at zero.

### Equations

Let $f(t, A, B)$ be the flux from compartment $A$ to $B$ at time $t$.

#### Vaccination

Assume that first dose vaccination begins at some rate, continues at that rate, then stops.
Second dose vaccinations occur in a similar block, delayed in time.
Rates of first and second dose administration are such that, if the two vaccination blocks overlapped, they would hit the maximum rate.

First derive the duration $T = V_\mathrm{tot} / \dot{V}_\mathrm{max}$ of each vaccination block, i.e., the total doses available divided by the maximum rate at which they can be administered.

$$
  \dot{V}_1(t) = \begin{cases}
                   \frac{\dot{V}_\mathrm{max}}{1 + p_{V2}} & t_V \leq t < t_V + T \\
                   0                                       & \text{otherwise}
                 \end{cases}
$$

The second-dose rate is:

$$
  \dot{V}_2(t) = \begin{cases}
                   \frac{p_{V2}}{1 + p_{V2}} \dot{V}_\mathrm{max} & t_V + \Delta t_{V2}
                   \leq t < t_V + \Delta t_{V2} + T               \\
                   0                                              & \text{otherwise}
                 \end{cases}
$$

The fluxes into the vaccine-protected compartments are:

$$
  \begin{align*}
    f(t, \mathrm{SU}_i, \mathrm{SV}_i)  & = \frac{\mathrm{SU}_i(t)}{\mathrm{SU}_i(t) + \mathrm{EU}_i(t) + \mathrm{IU}_i(t) + \mathrm{RU}_i(t)} \frac{N_i}{N} \dot{V}_1(t - \tau_\mathrm{ramp}) \\
    f(t, \mathrm{SV}_i, \mathrm{S2V}_i) & = \frac{\mathrm{SV}_i(t)}{\mathrm{SV}_i(t) + \mathrm{EV}_i(t) + \mathrm{IV}_i(t) + \mathrm{RV}_i(t)} \frac{N_i}{N} \dot{V}_2(t - \tau_\mathrm{ramp})
  \end{align*}
$$

Vaccines only provide protection if the dose-to-protection delay completes before exposure.
Thus, individuals keep their vaccine protection status (U, V, or 2V) as they transition from $S$ to $E$, $I$, and $R$.

#### Transmission

Under the default vaccine assumptions, the effective number of infectious people in group $j$, accounting for symptom prevention and outpatient antiviral treatment, is:

$$
  \begin{align*}
    I^\mathrm{eff}_j(t)
     & = \mathrm{IU}_j(t) \times (1 - \mathrm{FS}_j A_\mathrm{op} \mathrm{AVE}_I) \\
     & \quad + \mathrm{IV}_j(t)
    \times \left[ 1 - \mathrm{FS}_j (1 - \mathrm{VE}_P) A_\mathrm{op} \mathrm{AVE}_I \right] \\
     & \quad + \mathrm{I2V}_j(t)
    \times \left[ 1 - \mathrm{FS}_j (1 - \mathrm{VE}_{2P}) A_\mathrm{op} \mathrm{AVE}_I \right]
  \end{align*}
$$

Note that symptomatic infections are assumed equally infectious as asymptomatic infections.
The force of infection on age group $i$ is:

$$
  \phi_i(t) = \frac{\beta}{N} \sum_j c_{ij} I^\mathrm{eff}_j(t)
$$

Note that $\beta$ is divided by $N$ to convert from numbers of people (in terms of which $R_0$ is defined) to proportions so that the fluxes from susceptible to exposed are:

$$
  \begin{align*}
    f(t, \mathrm{SU}_i, \mathrm{EU}_i)   & = \phi_i \frac{\mathrm{SU}_i(t)}{N_i/N}                         \\
    f(t, \mathrm{SV}_i, \mathrm{EV}_i)   & = \phi_i (1 - \mathrm{VE}_S) \frac{\mathrm{SV}_i(t)}{N_i/N}     \\
    f(t, \mathrm{S2V}_i, \mathrm{E2V}_i) & = \phi_i (1 - \mathrm{VE}_{2S}) \frac{\mathrm{S2V}_i(t)}{N_i/N}
  \end{align*}
$$

#### Latency, infectiousness, and recovery

$$
  \begin{align*}
    f(t, \mathrm{EU}_i, \mathrm{IU}_i) & = \mathrm{EU}_i(t) \frac{1}{T_E} \\
    f(t, \mathrm{IU}_i, \mathrm{RU}_i) & = \mathrm{IU}_i(t) \frac{1}{T_I}
  \end{align*}
$$

and similarly for the vaccinated compartments.

#### Severity

Cumulative counts of outcomes are tracked using auxiliary compartments.
These compartments are for accounting purposes only.

Cumulative numbers of symptomatic infections are tracked in auxiliary compartments $Y^\mathrm{cum}_i$ that do not affect the transmission dynamics.
Symptom onset is assumed to occur at the onset of infectiousness (i.e., the $E \to I$ transition).
The rates of new symptomatic infections are:

$$
  \dot{Y}^\mathrm{cum}_i(t)
  = \mathrm{FS}_i
    \times \left[ f(t, \mathrm{EU}_i, \mathrm{IU}_i) + (1 - \mathrm{VE}_P) f(t, \mathrm{EV}_i, \mathrm{IV}_i) + (1 - \mathrm{VE}_{2P}) f(t, \mathrm{E2V}_i, \mathrm{I2V}_i) \right]
$$

Cumulative numbers of hospitalizations and deaths are tracked in auxiliary compartments $H^\mathrm{cum}_i$ and $D^\mathrm{cum}_i$.
To create exponentially-distributed delays from symptom onset to hospitalization and death, counts are created in auxiliary compartments $H^\mathrm{pre}_i$ and $D^\mathrm{pre}_i$.
The counts then flow into $H^\mathrm{cum}_i$ and $D^\mathrm{cum}_i$.

$$
  \begin{align*}
    \dot{H}^\mathrm{pre}_i(t) & = (1 - A_\mathrm{op} \mathrm{AVE}_H) \times \mathrm{SHR}_i \times \dot{Y}^\mathrm{cum}_i(t) - H^\mathrm{pre}_i(t) \frac{1}{T_H^\mathrm{pre}}                                                          \\
    \dot{D}^\mathrm{pre}_i(t) & = (1 - A_\mathrm{op} \mathrm{AVE}_H) (1 - A_\mathrm{ip} \mathrm{AVE}_D) \times \mathrm{SHR}_i \times \mathrm{HFR}_i \times \dot{Y}^\mathrm{cum}_i(t) - D^\mathrm{pre}_i(t) \frac{1}{T_D^\mathrm{pre}} \\
    \dot{H}^\mathrm{cum}_i(t) & = H^\mathrm{pre}_i(t) \frac{1}{T_H^\mathrm{pre}}                                                                                                                                                      \\
    \dot{D}^\mathrm{cum}_i(t) & = D^\mathrm{pre}_i(t) \frac{1}{T_D^\mathrm{pre}}
  \end{align*}
$$

## Interventions

### Changes in social contact

Define the parameters:

- $t_\mathrm{start}$: time that the intervention starts
- $\Delta t_\mathrm{duration}$: duration of the intervention
- $\mathrm{Eff}_{ij}$: proportional reduction in the contact rate between age groups $i$ and $j$, assumed constant over the duration, with $\mathrm{Eff}_{ij} = \mathrm{Eff}_{ji}$

During the period $t_\mathrm{start} \leq t < t_\mathrm{start} + \Delta t_\mathrm{duration}$, the effective contact rate between age groups $i$ and $j$ decreases from $\beta c_{ij}$ to $(1 - \mathrm{Eff}_{ij}) \beta c_{ij}$.

### Vaccination and antivirals

See the base model description above.

## Parameter values

### Population and influenza characteristics

#### Simulation duration (days)

- **Default:** 365
- **Range:** 1–400
- **Description:** Number of days simulated

#### Population size

- **Presets:** 330,000,000 (default); 10,000,000; 1,000,000
- **Range:** 10,000–400,000,000
- **Description:** The total number of people in the simulation

#### Prior immunity

- **Default:** 0%
- **Range:** 0%–100%
- **Description:** Proportion of the population that is immune at the start of the simulation and therefore unable to become infected during the simulated outbreak

#### Initial infections per million population

- **Default:** 3
- **Range:** 0–1,000
- **Description:** Number of people infected per million population at the start of the simulation

#### Pandemic severity presets

##### Low severity (default)

- **Basic reproduction number:** 1.3
- **Symptomatic-hospitalization ratio:** Children: 0.2%; Adults: 0.4%
- **Hospitalization-fatality ratio:** Children: 2%; Adults: 6%

##### Moderate severity (e.g., 2009)

- **Basic reproduction number:** 1.5
- **Symptomatic-hospitalization ratio:** Children: 0.2%; Adults: 0.4%
- **Hospitalization-fatality ratio:** Children: 2%; Adults: 6%

##### High severity (e.g., 1957)

- **Basic reproduction number:** 1.6
- **Symptomatic-hospitalization ratio:** Children: 0.5%; Adults: 1.1%
- **Hospitalization-fatality ratio:** Children: 4%; Adults: 8%

##### Very high severity (e.g., 1918)

- **Basic reproduction number:** 1.8
- **Symptomatic-hospitalization ratio:** Children: 3%; Adults: 7%
- **Hospitalization-fatality ratio:** Children: 10%; Adults: 20%

#### Basic reproduction number

- **Range:** 1.0–2.5
- **Description:** Average number of people infected by one infectious person in a population with no prior immunity and no public health interventions
- **References:** [Reed et al. (2013)](https://doi.org/10.3201/eid1901.120124), [Biggerstaff et al. (2014)](https://doi.org/10.1186/1471-2334-14-480), [Qualls et al. (2017)](http://dx.doi.org/10.15585/mmwr.rr6601a1)

#### Latent period (days)

- **Default:** 1.5
- **Range:** 0.5–2.5
- **Description:** Average time from infection to becoming infectious
- **References:** [Tuite et al. (2010)](https://doi.org/10.1503/cmaj.091807), [Cori et al. (2012)](https://doi.org/10.1016/j.epidem.2012.06.001), [Chan et al. (2025)](https://doi.org/10.1016/j.epidem.2025.100815)

#### Infectious period (days)

- **Default:** 2.0
- **Range:** 1–4.5
- **Description:** Average time an infected person can transmit influenza
- **References:** [Tuite et al. (2010)](https://doi.org/10.1503/cmaj.091807), [Cori et al. (2012)](https://doi.org/10.1016/j.epidem.2012.06.001), [Suess et al. (2012)](https://doi.org/10.1371/journal.pone.0051653), [Chan et al. (2025)](https://doi.org/10.1016/j.epidem.2025.100815)

#### Symptomatic fraction

- **Default:** Children: 60%; Adults: 60%
- **Range:** 30%–80%
- **Description:** Proportion of infections that develop symptoms in the absence of interventions.
  Symptomatic and asymptomatic infections are assumed to be equally infectious in the absence of interventions.
  When "All Ages" is enabled, the same parameter values apply to all age groups.
- **References:** [Biddle et al. (2025)](https://doi.org/10.1093/infdis/jiae591)

#### Symptomatic-hospitalization ratio

- **Range:** 0%–30%
- **Description:** Proportion of symptomatic illnesses that result in hospitalization in the absence of interventions
- **References:** [Qualls et al. (2017)](http://dx.doi.org/10.15585/mmwr.rr6601a1)

#### Hospitalization-fatality ratio

- **Range:** 0%–30%
- **Description:** Proportion of hospitalizations that result in death in the absence of interventions
- **References:** [Qualls et al. (2017)](http://dx.doi.org/10.15585/mmwr.rr6601a1)

### Vaccination

#### Number of doses

- **Default:** One dose
- **Range:** One dose, Two doses
- **Description:** Choose a one-dose or two-dose vaccination schedule
- **References:** [CDC (2018)](https://www.cdc.gov/pandemic-flu/media/2018-Influenza-Guidance.pdf)

#### Start of vaccination campaign

- **Default:** 100
- **Range:** 0 to *Simulation duration (days)*
- **Description:** Simulation day on which vaccine administration begins
- **References:** [CDC (2017)](https://www.cdc.gov/pandemic-flu/media/pan-flu-report-2017v2.pdf)

#### Total doses available

- **Population presets:** 330 million: 250,000,000 (default); 10 million: 7,500,000; 1 million: 750,000
- **Range:** 0 to *Population size* × *Number of doses*
- **Description:** Total number of vaccine doses available during the simulation

#### Maximum daily administration rate

- **Population presets:** 330 million: 2,000,000 (default); 10 million: 100,000; 1 million: 10,000
- **Range:** 0 to *Population size* ÷ 10
- **Description:** Maximum number of vaccine doses that can be administered per day
- **References:** [Diesel et al. (2021)](http://dx.doi.org/10.15585/mmwr.mm7025e1)

#### Delay between doses (two-dose schedule only)

- **Default:** 30
- **Range:** 14 to *Simulation duration (days)*
- **Description:** Time that a person must wait before receiving their second dose, in days

#### Proportion of vaccinees who receive 2 doses (two-dose schedule only)

- **Default:** 90%
- **Range:** 0%–100%
- **Description:** Of people who receive a first dose, the proportion that also receive a second dose

#### Delay from dose to protection (days)

- **Default:** 14
- **Range:** 0–30
- **Description:** Time from vaccination until protection (for both one-dose or two-dose schedule).
  Individuals infected before the delay is complete have no protection from vaccination.
- **References:** [CDC (2025)](https://www.cdc.gov/flu/vaccines/vaccinations.html)

#### Vaccine effectiveness against infection

- **Default:** Dose 1: 5%; dose 2: 10%
- **Range:** Low: 0% to 5%; Medium: >5% to 25%; High: >25% to 75%
- **Description:** Proportional reduction in the probability of becoming infected after vaccine protection develops
- **Two-dose label:** Vaccine effectiveness against infection (1st and 2nd dose)
- **Two-dose description:** Proportional reduction in the probability of becoming infected after vaccine protection develops.
  The left handle is the effect after the first dose, the right handle after the second.
- **References:** [Grijalva et al. (2024)](https://doi.org/10.1001/jamanetworkopen.2024.46814), [Belongia et al. (2016)](https://doi.org/10.1016/S1473-3099(16)00129-8)

#### Vaccine effectiveness against symptomatic illness given infection

- **Default:** Dose 1: 65%; dose 2: 75%
- **Range:** Low: 0% to 30%; Medium: >30% to 60%; High: >60% to 100%
- **Description:** Proportional reduction in the probability of developing symptoms among people who become infected after vaccine protection develops
- **Two-dose label:** Vaccine effectiveness against progression to symptomatic illness (1st and 2nd dose)
- **Two-dose description:** Proportional reduction in the probability of developing symptoms among people who become infected after vaccine protection develops.
  The left handle is the effect after the first dose, the right handle after the second.
- **References:** [CDC (2026)](https://www.cdc.gov/flu-vaccines-work/php/effectiveness-studies/index.html), [Belongia et al. (2016)](https://doi.org/10.1016/S1473-3099(16)00129-8)

### Antiviral treatment

#### Proportion of symptomatic illnesses that receive outpatient antivirals

- **Default:** 10%
- **Range:** 0%–100%
- **Description:** Proportion of symptomatic illnesses that seek care, are prescribed outpatient antivirals, and adhere to treatment while infectious
- **References:** [Morris et al. (2026)](https://doi.org/10.64898/2026.09.10.26362674), [McNair et al. (2026)](https://doi.org/10.1093/ofid/ofag587)

#### Antiviral effectiveness against onward transmission

- **Default:** 10%
- **Range:** Low: 0% to 5%; Medium: >5% to 20%; High: >20% to 50%
- **Description:** Proportional reduction in infectiousness among symptomatic people who receive outpatient antivirals and complete treatment.
  The model does not explicitly incorporate the timing of antiviral treatment.
- **References:** [Morris et al. (2026)](https://doi.org/10.64898/2026.09.10.26362674)

#### Antiviral effectiveness against hospitalization

- **Default:** 20%
- **Range:** Low: 0% to 20%; Medium: >20% to 40%; High: >40% to 70%
- **Description:** Proportional reduction in hospitalization risk among symptomatic people who receive outpatient antivirals and complete treatment.
  The model does not explicitly incorporate the timing of antiviral treatment.
- **References:** [Morris et al. (2026)](https://doi.org/10.64898/2026.09.10.26362674), [Morris et al. (2025)](https://doi.org/10.1093/infdis/jiaf061)

#### Proportion of hospitalized patients that receive inpatient antivirals

- **Default:** 85%
- **Range:** 0%–100%
- **Description:** Proportion of hospitalized patients that are prescribed inpatient antivirals, and complete the full treatment course
- **References:** [O'Halloran et al. (2025)](http://dx.doi.org/10.15585/mmwr.mm7434a1)

#### Antiviral effectiveness against death

- **Default:** 20%
- **Range:** Low: 0% to 20%; Medium: >20% to 40%; High: >40% to 70%
- **Description:** Proportional reduction in death risk among hospitalized people who receive inpatient antivirals.
  The model assumes that all deaths occur among hospitalized patients.
- **References:** [Muthuri et al. (2014)](https://doi.org/10.1016/s2213-2600(14)70041-4), [Pott et al. (2025)](https://doi.org/10.1093/ofid/ofaf058), [Lewis et al. (2025)](https://doi.org/10.1093/cid/ciae584)

### Changes in social contact

#### Start day

- **Default:** 80
- **Range:** 0 to *Simulation duration (days)*
- **Description:** First simulation day on which the change in contact rates takes effect

#### Duration (days)

- **Default:** 42
- **Range:** 1 to *Simulation duration (days)* − *Start day*
- **Description:** Number of days the change in contact rates remains in effect
- **References:** [Qualls et al. (2017)](http://dx.doi.org/10.15585/mmwr.rr6601a1)

#### Contact pattern presets

- **Reduced child-child contact (default):** Child–child: 40%; Child–adult: 0%; Adult–adult: 0%
- **Reduced adult-adult contact:** Child–child: 0%; Child–adult: 0%; Adult–adult: 40%
- **All contacts reduced:** Child–child: 40%; Child–adult: 40%; Adult–adult: 40%

#### Reduction in absolute contact rate

- **Range:** 0%–100%
- **Description:** Proportional reduction in the absolute contact rate within or between the indicated age groups, relative to that pair's rate without the intervention.
  Rates are not renormalized to preserve the total.
  The same proportional change applies in both directions (e.g., child-to-adult and adult-to-child).
- **References:** [Phuong et al. (2025)](https://doi.org/10.1186/s12879-025-10917-3), [Zhang et al. (2020)](https://doi.org/10.1126/science.abb8001)
