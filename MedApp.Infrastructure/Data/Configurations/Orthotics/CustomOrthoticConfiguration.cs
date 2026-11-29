using MedApp.Domain.Orthotics;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MedApp.Infrastructure.Data.Configurations.Orthotics;

public sealed class CustomOrthoticConfiguration : IEntityTypeConfiguration<CustomOrthotic>
{
    /// <summary>The longest status name, with room to spare.</summary>
    private const int MaxStatusLength = 20;

    public void Configure(EntityTypeBuilder<CustomOrthotic> builder)
    {
        builder.ToTable("CustomOrthotics");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Name).IsRequired().HasMaxLength(CustomOrthotic.MaxNameLength);

        // Stored by name, so the enum can be reordered freely (never in AGENTS.md's list of stored numbers).
        builder.Property(x => x.Status).IsRequired().HasConversion<string>().HasMaxLength(MaxStatusLength);

        // A patient with orthotics can't be deleted (DeletePatientHandler): the foreign key refuses a race too.
        builder.HasOne(x => x.Patient)
            .WithMany()
            .HasForeignKey(x => x.PatientId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(x => x.PatientId);

        // Its team (the team walls): set when it's made, never edited by hand. A team anything has is archived, never
        // deleted.
        builder.HasOne(x => x.Team)
            .WithMany()
            .HasForeignKey(x => x.TeamId)
            .OnDelete(DeleteBehavior.NoAction);
        builder.HasIndex(x => x.TeamId);
    }
}
